package com.infin8.termux.core

import android.content.Context
import androidx.compose.ui.text.AnnotatedString
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import java.io.IOException
import java.util.UUID

class TerminalSession(
    val id: String = UUID.randomUUID().toString(),
    initialTitle: String,
    private val context: Context,
    private val preferredShell: String = "auto",
    private val scope: CoroutineScope
) {
    private val _title = MutableStateFlow(initialTitle)
    val title: StateFlow<String> = _title

    private val buffer = AnsiTerminalBuffer(maxLines = 2500)

    private val _rendered = MutableStateFlow(AnnotatedString(""))
    val rendered: StateFlow<AnnotatedString> = _rendered

    private val _version = MutableStateFlow(0L)
    val version: StateFlow<Long> = _version

    private val _running = MutableStateFlow(false)
    val running: StateFlow<Boolean> = _running

    private val _shellLabel = MutableStateFlow("initializing")
    val shellLabel: StateFlow<String> = _shellLabel

    private val _diagnostics = MutableStateFlow<List<String>>(emptyList())
    val diagnostics: StateFlow<List<String>> = _diagnostics

    private var process: PtyProcess? = null
    private var readerJob: Job? = null
    private var lastRows = 30
    private var lastCols = 80

    fun rename(newTitle: String) {
        if (newTitle.isNotBlank()) _title.value = newTitle.trim()
    }

    fun start(rows: Int = 30, cols: Int = 80) {
        if (_running.value) return
        lastRows = rows
        lastCols = cols
        when (val resolution = TermuxShellResolver.resolve(context, preferredShell)) {
            is ShellResolutionResult.MissingBootstrap -> {
                _shellLabel.value = "missing"
                _diagnostics.value = resolution.searchedPaths
                appendChunk(
                    "\u001b[31mINFIN8 Terminal Hub: ${resolution.message}\u001b[0m\r\n" +
                        "Searched:\r\n" +
                        resolution.searchedPaths.joinToString("\r\n") { "  - $it" } +
                        "\r\n\r\n${resolution.remediation}\r\n"
                )
            }
            is ShellResolutionResult.Resolved -> {
                _diagnostics.value = resolution.diagnostics
                _shellLabel.value = resolution.shellName
                if (resolution.isFallbackSystemShell) {
                    appendChunk("\u001b[33m[notice] Termux bootstrap absent; using /system/bin/sh rescue shell.\u001b[0m\r\n")
                }
                val spawned = PtyProcess.spawn(resolution, rows, cols)
                if (spawned == null) {
                    appendChunk("\u001b[31mINFIN8 error: failed to allocate PTY for ${resolution.executable.absolutePath}\u001b[0m\r\n")
                    return
                }
                process = spawned
                _running.value = true
                readerJob = scope.launch(Dispatchers.IO) {
                    val buf = ByteArray(4096)
                    try {
                        while (true) {
                            val n = spawned.inputStream.read(buf)
                            if (n <= 0) break
                            // Never duplicate local echo: shell PTY writes back echoed characters here.
                            appendChunk(String(buf, 0, n, Charsets.UTF_8))
                        }
                    } catch (_: IOException) {
                        // Stream closed on session termination
                    } finally {
                        val exitCode = spawned.awaitExit()
                        _running.value = false
                        appendChunk("\r\n\u001b[90m[process exited with code $exitCode]\u001b[0m\r\n")
                    }
                }
            }
        }
    }

    /**
     * Streams raw keystrokes / escape sequences directly to the PTY master fd.
     * Characters appear immediately once echoed back by the PTY line discipline.
     */
    fun write(data: String) {
        val p = process ?: return
        if (data.isEmpty()) return
        scope.launch(Dispatchers.IO) {
            try {
                p.outputStream.write(data.toByteArray(Charsets.UTF_8))
                p.outputStream.flush()
            } catch (_: IOException) {
                // Process already closed
            }
        }
    }

    fun isPtyEchoEnabled(): Boolean = process?.isPtyEchoEnabled() ?: true

    fun resize(rows: Int, cols: Int) {
        val safeRows = rows.coerceAtLeast(8)
        val safeCols = cols.coerceAtLeast(24)
        if (safeRows == lastRows && safeCols == lastCols) return
        lastRows = safeRows
        lastCols = safeCols
        process?.resize(safeRows, safeCols)
    }

    fun clearScreen() {
        buffer.clear()
        _rendered.value = buffer.toAnnotatedString()
        _version.value += 1
        write("\u000c") // Ctrl+L prompts shell to redraw prompt cleanly
    }

    fun getPlainText(): String = buffer.toPlainText()

    fun close() {
        readerJob?.cancel()
        process?.terminate()
        process = null
        _running.value = false
    }

    private fun appendChunk(chunk: String) {
        buffer.feed(chunk)
        _rendered.value = buffer.toAnnotatedString()
        _version.value += 1
    }
}
