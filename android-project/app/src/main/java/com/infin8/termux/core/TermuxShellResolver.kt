package com.infin8.termux.core

import android.content.Context
import java.io.File

sealed class ShellResolutionResult {
    data class Resolved(
        val executable: File,
        val args: Array<String>,
        val env: Array<String>,
        val workingDir: File,
        val shellName: String,
        val isFallbackSystemShell: Boolean,
        val diagnostics: List<String>
    ) : ShellResolutionResult()

    data class MissingBootstrap(
        val message: String,
        val searchedPaths: List<String>,
        val remediation: String
    ) : ShellResolutionResult()
}

/**
 * Resolves a valid interactive shell executable on the actual installed filesystem
 * and configures Termux-compatible environment variables including SSL/APT paths
 * for `pkg update`.
 *
 * Fixes:
 *   1. exec("/data/data/com.infin8.termux/files/usr/bin/login"): No such file or directory
 *   2. Missing TERM / PS1 / SSL_CERT_FILE / APT_CONFIG / TMPDIR causing invisible prompt or pkg SSL errors.
 */
object TermuxShellResolver {
    private val SHELL_PRIORITY = listOf("bash", "zsh", "fish", "sh")

    fun resolve(
        context: Context,
        preferredShell: String? = null,
        allowSystemShellFallback: Boolean = true
    ): ShellResolutionResult {
        val prefix = TermuxPaths.prefixDir(context)
        val bin = TermuxPaths.binDir(context)
        val lib = TermuxPaths.libDir(context)
        val tmp = TermuxPaths.tmpDir(context)
        val home = TermuxPaths.homeDir(context)

        home.mkdirs()
        tmp.mkdirs()
        ensureAptCompatibilityFiles(prefix, tmp)

        val diagnostics = mutableListOf<String>()
        val searched = mutableListOf<String>()

        val loginBinary = File(bin, "login")
        diagnostics += if (loginBinary.exists() && loginBinary.canExecute()) {
            "Optional login binary present at ${loginBinary.absolutePath} (bypassed for direct shell exec)."
        } else {
            "Optional login binary absent at ${loginBinary.absolutePath}; proceeding directly with shell resolution."
        }

        val candidates = buildList {
            if (!preferredShell.isNullOrBlank() && preferredShell != "auto") {
                add(File(bin, preferredShell))
            }
            SHELL_PRIORITY.forEach { name ->
                val f = File(bin, name)
                if (none { it.absolutePath == f.absolutePath }) add(f)
            }
        }

        for (candidate in candidates) {
            searched += candidate.absolutePath
            if (candidate.isFile && candidate.canExecute()) {
                val shellName = candidate.name
                val shellArgs = listOf("-i")
                val envMap = buildEnvironmentMap(prefix, bin, lib, tmp, home, candidate.absolutePath)
                val wrapped = PrefixIsolationManager.wrapIfAvailable(
                    context = context,
                    shellExecutable = candidate,
                    shellRelativeBinPath = shellName,
                    shellArgs = shellArgs,
                    baseEnv = envMap
                )
                diagnostics += "Selected verified executable: ${candidate.absolutePath}"
                diagnostics += wrapped.note
                return ShellResolutionResult.Resolved(
                    executable = wrapped.executable,
                    args = wrapped.args,
                    env = wrapped.env.entries.map { "${it.key}=${it.value}" }.toTypedArray(),
                    workingDir = wrapped.hostWorkingDir,
                    shellName = if (wrapped.isolationActive) "$shellName (proot)" else shellName,
                    isFallbackSystemShell = false,
                    diagnostics = diagnostics
                )
            } else {
                val reason = when {
                    !candidate.exists() -> "missing"
                    !candidate.isFile -> "not a regular file"
                    else -> "not executable (+x missing)"
                }
                diagnostics += "Skipped ${candidate.absolutePath}: $reason"
            }
        }

        val systemShell = File("/system/bin/sh")
        searched += systemShell.absolutePath
        if (allowSystemShellFallback && systemShell.isFile && systemShell.canExecute()) {
            val env = buildEnvironmentMap(prefix, bin, lib, tmp, home, systemShell.absolutePath)
                .entries.map { "${it.key}=${it.value}" }.toTypedArray()
            diagnostics += "Bootstrap shells missing in ${bin.absolutePath}; using /system/bin/sh rescue fallback."
            return ShellResolutionResult.Resolved(
                executable = systemShell,
                args = arrayOf(systemShell.absolutePath, "-i"),
                env = env,
                workingDir = home,
                shellName = "sh (system fallback)",
                isFallbackSystemShell = true,
                diagnostics = diagnostics
            )
        }

        return ShellResolutionResult.MissingBootstrap(
            message = "No executable Linux shell found under ${bin.absolutePath}.",
            searchedPaths = searched,
            remediation = "Open Storage Setup to download and extract the official upstream Termux ARM64 bootstrap (bootstrap-aarch64.zip)."
        )
    }

    /**
     * Ensures apt/pkg config files exist without overwriting user-modified sources.list or apt.conf.
     * Creates a separate apt.conf.infin8-proot mapped to /data/data/com.termux/files/usr so proot
     * sessions keep apt and dpkg aligned on the bind-mounted upstream prefix.
     */
    private fun ensureAptCompatibilityFiles(prefix: File, tmp: File) {
        try {
            val etcApt = File(prefix, "etc/apt")
            val listsPartial = File(prefix, "var/lib/apt/lists/partial")
            val cachePartial = File(prefix, "var/cache/apt/archives/partial")
            val dpkgDir = File(prefix, "var/lib/dpkg")
            etcApt.mkdirs()
            listsPartial.mkdirs()
            cachePartial.mkdirs()
            dpkgDir.mkdirs()

            val dpkgStatus = File(dpkgDir, "status")
            if (!dpkgStatus.exists()) dpkgStatus.createNewFile()

            val sourcesList = File(etcApt, "sources.list")
            if (!sourcesList.exists()) {
                sourcesList.writeText(
                    "deb https://packages-cf.termux.dev/apt/termux-main/ stable main\n"
                )
            }

            val aptConf = File(etcApt, "apt.conf")
            if (!aptConf.exists()) {
                val certFile = File(prefix, "etc/tls/cert.pem")
                aptConf.writeText(
                    buildString {
                        appendLine("Dir \"${prefix.absolutePath}\";")
                        appendLine("Dir::Etc \"etc/apt\";")
                        appendLine("Dir::State \"var/lib/apt\";")
                        appendLine("Dir::State::status \"${dpkgStatus.absolutePath}\";")
                        appendLine("Dir::Cache \"var/cache/apt\";")
                        appendLine("Dir::Bin::dpkg \"${File(prefix, "bin/dpkg").absolutePath}\";")
                        appendLine("APT::Architecture \"aarch64\";")
                        appendLine("Acquire::https::Verify-Peer \"true\";")
                        if (certFile.exists()) {
                            appendLine("Acquire::https::CaInfo \"${certFile.absolutePath}\";")
                        }
                        appendLine("Dir::Temp \"${tmp.absolutePath}\";")
                    }
                )
            }

            val prootAptConf = File(prefix, PrefixIsolationManager.PROOT_APT_CONF_RELATIVE)
            if (!prootAptConf.exists()) {
                val up = PrefixIsolationManager.UPSTREAM_PREFIX
                prootAptConf.writeText(
                    buildString {
                        appendLine("Dir \"$up\";")
                        appendLine("Dir::Etc \"etc/apt\";")
                        appendLine("Dir::State \"var/lib/apt\";")
                        appendLine("Dir::State::status \"$up/var/lib/dpkg/status\";")
                        appendLine("Dir::Cache \"var/cache/apt\";")
                        appendLine("Dir::Bin::dpkg \"$up/bin/dpkg\";")
                        appendLine("APT::Architecture \"aarch64\";")
                        appendLine("Acquire::https::Verify-Peer \"true\";")
                        appendLine("Acquire::https::CaInfo \"$up/etc/tls/cert.pem\";")
                        appendLine("Dir::Temp \"$up/tmp\";")
                    }
                )
            }
        } catch (_: Exception) {
            // Leave diagnostics untouched if prefix is not yet writable
        }
    }

    private fun buildEnvironmentMap(
        prefix: File,
        bin: File,
        lib: File,
        tmp: File,
        home: File,
        shellPath: String
    ): Map<String, String> {
        val certPem = File(prefix, "etc/tls/cert.pem")
        val aptConf = File(prefix, "etc/apt/apt.conf")
        val path = "${bin.absolutePath}:/system/bin:/system/xbin"
        return linkedMapOf(
            "HOME" to home.absolutePath,
            "PREFIX" to prefix.absolutePath,
            "PATH" to path,
            "TMPDIR" to tmp.absolutePath,
            "SHELL" to shellPath,
            "TERM" to "xterm-256color",
            "COLORTERM" to "truecolor",
            "LANG" to "en_US.UTF-8",
            "PS1" to "\\[\\033[32m\\]\\w\\[\\033[0m\\] \\$ ",
            "LD_LIBRARY_PATH" to lib.absolutePath,
            "SSL_CERT_FILE" to certPem.absolutePath,
            "CURL_CA_BUNDLE" to certPem.absolutePath,
            "APT_CONFIG" to aptConf.absolutePath,
            "TERMUX_PREFIX" to prefix.absolutePath,
            "TERMUX_APP_PACKAGE_MANAGER" to "apt",
            "ANDROID_ROOT" to (System.getenv("ANDROID_ROOT") ?: "/system"),
            "ANDROID_DATA" to (System.getenv("ANDROID_DATA") ?: "/data"),
            "INFIN8_APP_ID" to TermuxPaths.PACKAGE_ID,
            "INFIN8_VERSION" to "1.0.0"
        )
    }
}
