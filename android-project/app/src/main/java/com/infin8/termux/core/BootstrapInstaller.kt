package com.infin8.termux.core

import android.content.Context
import android.system.Os
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.zip.ZipInputStream

sealed class BootstrapState {
    data object NotInstalled : BootstrapState()
    data class Installing(val stage: String, val progress: Float) : BootstrapState()
    data class Ready(val bashPath: String, val fileCount: Int) : BootstrapState()
    data class Error(val message: String) : BootstrapState()
}

/**
 * Installs an official, compatible upstream Termux ARM64 bootstrap archive
 * (bootstrap-aarch64.zip) into app-private storage.
 *
 * No fake binaries are created or bundled. Users may also supply a local
 * bootstrap-aarch64.zip obtained directly from termux/termux-packages releases.
 */
object BootstrapInstaller {
    const val UPSTREAM_RELEASE_TAG = "bootstrap-2026.02.12-r1+apt.android-7"
    const val UPSTREAM_ARM64_SHA256 =
        "ea2aeba8819e517db711f8c32369e89e7c52cee73e07930ff91185e1ab93f4f3"
    const val UPSTREAM_ARM64_URL =
        "https://github.com/termux/termux-packages/releases/download/$UPSTREAM_RELEASE_TAG/bootstrap-aarch64.zip"

    fun inspect(context: Context): BootstrapState {
        val bash = File(TermuxPaths.binDir(context), "bash")
        val sh = File(TermuxPaths.binDir(context), "sh")
        return when {
            bash.isFile && bash.canExecute() -> {
                val count = TermuxPaths.binDir(context).listFiles()?.size ?: 0
                BootstrapState.Ready(bash.absolutePath, count)
            }
            sh.isFile && sh.canExecute() -> {
                val count = TermuxPaths.binDir(context).listFiles()?.size ?: 0
                BootstrapState.Ready(sh.absolutePath, count)
            }
            else -> BootstrapState.NotInstalled
        }
    }

    suspend fun downloadAndInstall(
        context: Context,
        sourceUrl: String = UPSTREAM_ARM64_URL,
        onProgress: (stage: String, progress: Float) -> Unit
    ): BootstrapState = withContext(Dispatchers.IO) {
        val staging = TermuxPaths.stagingPrefixDir(context)
        val prefix = TermuxPaths.prefixDir(context)
        val archive = File(context.cacheDir, "bootstrap-aarch64.zip")

        try {
            if (staging.exists()) staging.deleteRecursively()
            staging.mkdirs()

            onProgress("Downloading upstream Termux ARM64 bootstrap...", 0.1f)
            val conn = (URL(sourceUrl).openConnection() as HttpURLConnection).apply {
                connectTimeout = 20_000
                readTimeout = 60_000
                instanceFollowRedirects = true
            }
            if (conn.responseCode !in 200..299) {
                return@withContext BootstrapState.Error(
                    "Upstream download returned HTTP ${conn.responseCode}. Verify URL or network access."
                )
            }

            val total = conn.contentLengthLong.coerceAtLeast(1L)
            var downloaded = 0L
            conn.inputStream.use { input ->
                FileOutputStream(archive).use { output ->
                    val buffer = ByteArray(16 * 1024)
                    while (true) {
                        val read = input.read(buffer)
                        if (read <= 0) break
                        output.write(buffer, 0, read)
                        downloaded += read
                        onProgress(
                            "Downloading bootstrap (${downloaded / 1024} KB)...",
                            0.1f + (downloaded.toFloat() / total.toFloat()).coerceIn(0f, 1f) * 0.45f
                        )
                    }
                }
            }

            if (sourceUrl == UPSTREAM_ARM64_URL) {
                onProgress("Verifying SHA-256 checksum...", 0.56f)
                val md = java.security.MessageDigest.getInstance("SHA-256")
                archive.inputStream().use { input ->
                    val buf = ByteArray(16 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        md.update(buf, 0, n)
                    }
                }
                val actual = md.digest().joinToString("") { "%02x".format(it) }
                if (!actual.equals(UPSTREAM_ARM64_SHA256, ignoreCase = true)) {
                    return@withContext BootstrapState.Error(
                        "SHA-256 mismatch: expected $UPSTREAM_ARM64_SHA256, got $actual. Aborting without touching existing data."
                    )
                }
            }

            onProgress("Extracting archive with path safety verification...", 0.6f)
            val symlinks = mutableListOf<Pair<String, String>>()
            val stagingCanonical = staging.canonicalPath

            ZipInputStream(BufferedInputStream(archive.inputStream())).use { zip ->
                var entry = zip.nextEntry
                while (entry != null) {
                    val name = entry.name
                    if (name == "SYMLINKS.txt") {
                        val text = zip.bufferedReader().readText()
                        text.lineSequence().forEach { line ->
                            val parts = line.split("\u2190")
                            if (parts.size == 2) {
                                symlinks += parts[0].trim() to parts[1].trim()
                            }
                        }
                    } else {
                        val outFile = File(staging, name)
                        if (!outFile.canonicalPath.startsWith(stagingCanonical + File.separator)) {
                            throw SecurityException("Blocked zip-slip entry: $name")
                        }
                        if (entry.isDirectory) {
                            outFile.mkdirs()
                        } else {
                            outFile.parentFile?.mkdirs()
                            FileOutputStream(outFile).use { zip.copyTo(it) }
                            if (name.startsWith("bin/") || name.startsWith("libexec/")) {
                                Os.chmod(outFile.absolutePath, 493) // 0755
                            }
                        }
                    }
                    zip.closeEntry()
                    entry = zip.nextEntry
                }
            }

            onProgress("Creating Termux symlinks (${symlinks.size})...", 0.85f)
            for ((target, linkName) in symlinks) {
                val linkFile = File(staging, linkName)
                linkFile.parentFile?.mkdirs()
                if (linkFile.exists()) linkFile.delete()
                try {
                    Os.symlink(target, linkFile.absolutePath)
                } catch (_: Exception) {
                    // Skip duplicate/unsupported symlink entries safely
                }
            }

            val stagingBash = File(staging, "bin/bash")
            if (!stagingBash.isFile) {
                return@withContext BootstrapState.Error(
                    "Extracted archive did not contain bin/bash. Verify this is an upstream Termux bootstrap-aarch64.zip."
                )
            }
            Os.chmod(stagingBash.absolutePath, 493)

            onProgress("Finalizing private PREFIX directory (preserving existing HOME)...", 0.95f)
            val backup = File(context.filesDir, "usr.bak-${System.currentTimeMillis()}")
            if (prefix.exists() && !prefix.renameTo(backup)) {
                return@withContext BootstrapState.Error(
                    "Could not safely back up existing PREFIX to ${backup.name}. Existing installation preserved."
                )
            }
            if (!staging.renameTo(prefix)) {
                if (backup.exists() && !prefix.exists()) backup.renameTo(prefix)
                return@withContext BootstrapState.Error(
                    "Failed to move staging prefix into ${prefix.absolutePath}. Previous installation restored."
                )
            }

            TermuxPaths.ensureBaseDirectories(context)
            val count = TermuxPaths.binDir(context).listFiles()?.size ?: 0
            onProgress("Bootstrap ready.", 1.0f)
            BootstrapState.Ready(File(TermuxPaths.binDir(context), "bash").absolutePath, count)
        } catch (e: Exception) {
            BootstrapState.Error("Bootstrap installation failed: ${e.message ?: e::class.java.simpleName}")
        } finally {
            archive.delete()
        }
    }
}
