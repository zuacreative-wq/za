package com.infin8.termux.core

import java.io.FileDescriptor
import java.io.FileInputStream
import java.io.FileOutputStream
import java.lang.reflect.Field

class PtyProcess private constructor(
    val ptmFd: Int,
    val pid: Int,
    val inputStream: FileInputStream,
    val outputStream: FileOutputStream
) {
    private external fun setPtyWindowSize(fd: Int, pid: Int, rows: Int, cols: Int)
    private external fun isEchoEnabled(fd: Int): Boolean
    private external fun waitFor(pid: Int): Int
    private external fun killProcessGroup(pid: Int, sig: Int)
    private external fun closeFd(fd: Int)

    fun resize(rows: Int, cols: Int) {
        setPtyWindowSize(ptmFd, pid, rows, cols)
    }

    /**
     * Queries the PTY termios ECHO flag so input handling never duplicates
     * characters when the shell or interactive app is already echoing them.
     */
    fun isPtyEchoEnabled(): Boolean = isEchoEnabled(ptmFd)

    fun awaitExit(): Int = waitFor(pid)

    fun terminate() {
        killProcessGroup(pid, 15) // SIGTERM
        closeFd(ptmFd)
    }

    fun forceKill() {
        killProcessGroup(pid, 9) // SIGKILL
        closeFd(ptmFd)
    }

    companion object {
        init {
            System.loadLibrary("infin8_pty")
        }

        private external fun createSubprocess(
            cmd: String,
            cwd: String,
            args: Array<String>,
            env: Array<String>,
            rows: Int,
            cols: Int
        ): IntArray?

        fun spawn(
            resolved: ShellResolutionResult.Resolved,
            rows: Int,
            cols: Int
        ): PtyProcess? {
            val pair = createSubprocess(
                resolved.executable.absolutePath,
                resolved.workingDir.absolutePath,
                resolved.args,
                resolved.env,
                rows,
                cols
            ) ?: return null

            val fdObj = wrapFileDescriptor(pair[0])
            return PtyProcess(
                ptmFd = pair[0],
                pid = pair[1],
                inputStream = FileInputStream(fdObj),
                outputStream = FileOutputStream(fdObj)
            )
        }

        private fun wrapFileDescriptor(rawFd: Int): FileDescriptor {
            val fd = FileDescriptor()
            val field: Field = FileDescriptor::class.java.getDeclaredField("descriptor")
            field.isAccessible = true
            field.setInt(fd, rawFd)
            return fd
        }
    }
}
