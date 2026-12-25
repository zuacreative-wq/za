package com.infin8.termux.core

import android.content.Context
import android.system.Os
import java.io.File

data class ProotReadiness(
    val ready: Boolean,
    val prootBinary: File?,
    val loaderBinary: File?,
    val shmemLib: File?,
    val tallocLib: File?,
    val tallocSonameLink: File?,
    val missingComponents: List<String>,
    val detail: String
)

data class WrappedExecution(
    val executable: File,
    val args: Array<String>,
    val env: Map<String, String>,
    val hostWorkingDir: File,
    val isolationActive: Boolean,
    val note: String
)

/**
 * Option B: Safe Termux prefix isolation using proot bind-mounts.
 *
 * Verified upstream Termux ARM64 packages bundled unmodified in jniLibs/arm64-v8a/:
 * - libproot.so          <- proot 5.1.107.105 (GPL-2.0, 16 KB aligned, DT_NEEDED: libtalloc.so.2, libandroid-shmem.so, libc.so)
 * - libproot-loader.so   <- proot/libexec/proot/loader (aarch64 static ELF, 16 KB aligned)
 * - libandroid-shmem.so  <- libandroid-shmem 0.7 (BSD-3-Clause, 16 KB aligned)
 * - libtalloc.so         <- libtalloc 2.6.0 (libtalloc.so.2.6.0, GPL-3.0 notice, 16 KB aligned)
 *
 * Why NOT pass "-0" (fake root):
 * Official termux/termux-tools scripts/pkg.in checks `if [[ "$(id -u)" == "0" ]]` and aborts
 * with "Error: Cannot run 'pkg' command as root". Termux apt/dpkg run as the non-root app UID.
 *
 * Why create a runtime libtalloc.so.2 symlink:
 * Android Gradle Plugin ignores versioned shared library names that do not end in ".so" inside
 * jniLibs/. Packaging unmodified libtalloc.so.2.6.0 as libtalloc.so preserves exact upstream
 * checksums and 16 KB PT_LOAD alignment; a symlink in filesDir/proot-lib/libtalloc.so.2 satisfies
 * libproot.so's DT_NEEDED entry via LD_LIBRARY_PATH at proot startup only. Inside the guest shell,
 * env resets LD_LIBRARY_PATH to /data/data/com.termux/files/usr/lib so host libs never leak.
 */
object PrefixIsolationManager {
    const val UPSTREAM_BASE = "/data/data/com.termux/files"
    const val UPSTREAM_PREFIX = "$UPSTREAM_BASE/usr"
    const val UPSTREAM_HOME = "$UPSTREAM_BASE/home"
    const val UPSTREAM_TMP = "$UPSTREAM_PREFIX/tmp"
    const val PROOT_APT_CONF_RELATIVE = "etc/apt/apt.conf.infin8-proot"

    private val CONDITIONAL_SYSTEM_BINDS = listOf(
        "/apex",
        "/vendor",
        "/system_ext",
        "/product",
        "/odm",
        "/linkerconfig/ld.config.txt",
        "/property_contexts",
        "/storage"
    )

    fun findProotBinary(context: Context): File? =
        findNativeFile(context, "libproot.so", requireExecutable = true)

    fun findProotLoader(context: Context): File? =
        findNativeFile(context, "libproot-loader.so", requireExecutable = true)

    fun findShmemLib(context: Context): File? =
        findNativeFile(context, "libandroid-shmem.so", requireExecutable = false)

    fun findTallocLib(context: Context): File? =
        findNativeFile(context, "libtalloc.so", requireExecutable = false)

    private fun findNativeFile(context: Context, name: String, requireExecutable: Boolean): File? {
        val nativeDir = File(context.applicationInfo.nativeLibraryDir)
        val candidate = File(nativeDir, name)
        if (!candidate.isFile) return null
        if (requireExecutable && !candidate.canExecute()) return null
        return candidate
    }

    fun inspectReadiness(context: Context): ProotReadiness {
        val proot = findProotBinary(context)
        val loader = findProotLoader(context)
        val shmem = findShmemLib(context)
        val talloc = findTallocLib(context)
        val missing = mutableListOf<String>()
        if (proot == null) missing += "libproot.so"
        if (loader == null) missing += "libproot-loader.so"
        if (shmem == null) missing += "libandroid-shmem.so"
        if (talloc == null) missing += "libtalloc.so"

        val tallocLink = if (talloc != null) ensureTallocSonameLink(context, talloc) else null
        if (talloc != null && tallocLink == null) {
            missing += "libtalloc.so.2 symlink"
        }

        val ready = missing.isEmpty()
        val detail = if (ready) {
            "proot 5.1.107.105 ready (nativeLibraryDir=${context.applicationInfo.nativeLibraryDir})"
        } else {
            "Missing required proot component(s): ${missing.joinToString(", ")}"
        }
        return ProotReadiness(
            ready = ready,
            prootBinary = proot,
            loaderBinary = loader,
            shmemLib = shmem,
            tallocLib = talloc,
            tallocSonameLink = tallocLink,
            missingComponents = missing,
            detail = detail
        )
    }

    private fun ensureTallocSonameLink(context: Context, tallocLib: File): File? {
        return try {
            val linkDir = File(context.filesDir, "proot-lib")
            if (!linkDir.exists()) linkDir.mkdirs()
            val link = File(linkDir, "libtalloc.so.2")
            val targetPath = tallocLib.absolutePath
            val needsRecreate = try {
                Os.readlink(link.absolutePath) != targetPath
            } catch (_: Exception) {
                true
            }
            if (needsRecreate) {
                if (link.exists() || isSymlink(link)) {
                    link.delete()
                }
                Os.symlink(targetPath, link.absolutePath)
            }
            link
        } catch (_: Exception) {
            null
        }
    }

    private fun isSymlink(file: File): Boolean = try {
        Os.lstat(file.absolutePath).st_mode and 0xF000 == 0xA000
    } catch (_: Exception) {
        false
    }

    fun wrapIfAvailable(
        context: Context,
        shellExecutable: File,
        shellRelativeBinPath: String,
        shellArgs: List<String>,
        baseEnv: Map<String, String>
    ): WrappedExecution {
        val home = TermuxPaths.homeDir(context)
        val readiness = inspectReadiness(context)
        val proot = readiness.prootBinary
        val loader = readiness.loaderBinary
        val tallocLink = readiness.tallocSonameLink

        if (!readiness.ready || proot == null || loader == null || tallocLink == null) {
            return WrappedExecution(
                executable = shellExecutable,
                args = arrayOf(shellExecutable.absolutePath) + shellArgs,
                env = baseEnv,
                hostWorkingDir = home,
                isolationActive = false,
                note = "Direct exec (${readiness.detail}). " +
                    "Basic shell works, but unmodified upstream apt/dpkg/pkg expect $UPSTREAM_PREFIX."
            )
        }

        val prefix = TermuxPaths.prefixDir(context)
        val tmp = TermuxPaths.tmpDir(context)
        val nativeDir = File(context.applicationInfo.nativeLibraryDir)
        val prootLibDir = tallocLink.parentFile ?: File(context.filesDir, "proot-lib")
        tmp.mkdirs()

        val mappedShell = "$UPSTREAM_PREFIX/bin/$shellRelativeBinPath"
        val guestAptConf = "$UPSTREAM_PREFIX/$PROOT_APT_CONF_RELATIVE"
        val guestCert = "$UPSTREAM_PREFIX/etc/tls/cert.pem"

        val args = mutableListOf(
            proot.absolutePath,
            "--kill-on-exit",
            "--link2symlink",
            "-b", "${prefix.absolutePath}:$UPSTREAM_PREFIX",
            "-b", "${home.absolutePath}:$UPSTREAM_HOME",
            "-b", "${tmp.absolutePath}:/tmp",
            "-b", "/dev:/dev",
            "-b", "/proc:/proc",
            "-b", "/sys:/sys",
            "-b", "/system:/system"
        )

        for (sysPath in CONDITIONAL_SYSTEM_BINDS) {
            if (File(sysPath).exists()) {
                args += "-b"
                args += "$sysPath:$sysPath"
            }
        }

        args += "-w"
        args += UPSTREAM_HOME

        // Reset host proot LD_LIBRARY_PATH / PROOT_* inside the guest process so apt, dpkg, and
        // installed packages resolve exclusively against /data/data/com.termux/files/usr/lib.
        val hostEnvBin = File(prefix, "bin/env")
        if (hostEnvBin.isFile && hostEnvBin.canExecute()) {
            args += "$UPSTREAM_PREFIX/bin/env"
            args += "-u"
            args += "PROOT_LOADER"
            args += "-u"
            args += "PROOT_LOADER_32"
            args += "-u"
            args += "PROOT_TMP_DIR"
            args += "-u"
            args += "LD_PRELOAD"
            args += "LD_LIBRARY_PATH=$UPSTREAM_PREFIX/lib"
        }

        args += mappedShell
        args.addAll(shellArgs)

        // Host environment seen by linker64 when starting libproot.so.
        val hostEnv = LinkedHashMap(baseEnv)
        hostEnv.remove("LD_PRELOAD")
        hostEnv["LD_LIBRARY_PATH"] = "${prootLibDir.absolutePath}:${nativeDir.absolutePath}"
        hostEnv["PROOT_LOADER"] = loader.absolutePath
        hostEnv["PROOT_TMP_DIR"] = tmp.absolutePath
        // Guest environment variables inherited across execve inside proot.
        hostEnv["PREFIX"] = UPSTREAM_PREFIX
        hostEnv["TERMUX_PREFIX"] = UPSTREAM_PREFIX
        hostEnv["TERMUX_APP_PACKAGE_MANAGER"] = "apt"
        hostEnv["TERMUX_MAIN_PACKAGE_FORMAT"] = "debian"
        hostEnv["HOME"] = UPSTREAM_HOME
        hostEnv["TMPDIR"] = UPSTREAM_TMP
        hostEnv["PATH"] = "$UPSTREAM_PREFIX/bin:/system/bin:/system/xbin"
        hostEnv["SHELL"] = mappedShell
        hostEnv["SSL_CERT_FILE"] = guestCert
        hostEnv["CURL_CA_BUNDLE"] = guestCert
        hostEnv["APT_CONFIG"] = guestAptConf
        hostEnv["INFIN8_REAL_PREFIX"] = prefix.absolutePath
        hostEnv["INFIN8_PROOT_ACTIVE"] = "1"

        return WrappedExecution(
            executable = proot,
            args = args.toTypedArray(),
            env = hostEnv,
            hostWorkingDir = home,
            isolationActive = true,
            note = "proot 5.1.107.105 active (non-root UID preserved): ${prefix.absolutePath} -> $UPSTREAM_PREFIX; " +
                "${home.absolutePath} -> $UPSTREAM_HOME; libtalloc.so.2 symlink resolved."
        )
    }
}
