package com.infin8.termux.core

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight

/**
 * Lightweight ANSI/VT100 terminal screen buffer supporting:
 * - Immediate single-character display from PTY echo (no double echo)
 * - Carriage return (\r), backspace (\b), newline (\n), tab (\t)
 * - CSI cursor movement (A/B/C/D/G/H/f), erase line (K), erase screen (J)
 * - SGR ANSI 16-color attributes, bold, reset, and default green/white styling
 * - Scrollback history retention
 */
class AnsiTerminalBuffer(private val maxLines: Int = 2000) {
    private data class Cell(val ch: Char, val fg: Color, val bold: Boolean)

    private val defaultFg = Color(0xFFE6EDF3)
    private var currentFg = defaultFg
    private var currentBold = false

    private val lines = ArrayList<ArrayList<Cell>>().apply { add(ArrayList()) }
    private var cursorRow = 0
    private var cursorCol = 0

    private enum class ParseState { NORMAL, ESC, CSI, OSC }
    private var state = ParseState.NORMAL
    private val escBuf = StringBuilder()

    @Synchronized
    fun feed(chunk: String) {
        for (ch in chunk) {
            when (state) {
                ParseState.NORMAL -> handleNormal(ch)
                ParseState.ESC -> when (ch) {
                    '[' -> {
                        state = ParseState.CSI
                        escBuf.clear()
                    }
                    ']' -> {
                        state = ParseState.OSC
                        escBuf.clear()
                    }
                    else -> state = ParseState.NORMAL
                }
                ParseState.CSI -> {
                    if (ch in '@'..'~') {
                        handleCsi(ch, escBuf.toString())
                        state = ParseState.NORMAL
                    } else {
                        escBuf.append(ch)
                    }
                }
                ParseState.OSC -> {
                    if (ch == '\u0007' || ch == '\\') {
                        state = ParseState.NORMAL
                    }
                }
            }
        }
    }

    private fun handleNormal(ch: Char) {
        when (ch) {
            '\u001b' -> state = ParseState.ESC
            '\r' -> cursorCol = 0
            '\n' -> {
                cursorRow += 1
                if (cursorRow >= lines.size) {
                    lines.add(ArrayList())
                    trimScrollback()
                }
                cursorCol = 0
            }
            '\b' -> if (cursorCol > 0) cursorCol -= 1
            '\t' -> {
                val spaces = 4 - (cursorCol % 4)
                repeat(spaces) { putChar(' ') }
            }
            '\u0007' -> { /* bell ignored cleanly */ }
            else -> if (ch.code >= 32) putChar(ch)
        }
    }

    private fun putChar(ch: Char) {
        ensureLine(cursorRow)
        val line = lines[cursorRow]
        while (line.size <= cursorCol) {
            line.add(Cell(' ', defaultFg, false))
        }
        line[cursorCol] = Cell(ch, currentFg, currentBold)
        cursorCol += 1
    }

    private fun handleCsi(finalByte: Char, paramsRaw: String) {
        val cleaned = paramsRaw.trimStart('?', '>')
        val parts = if (cleaned.isEmpty()) emptyList() else cleaned.split(';')
        val n = parts.firstOrNull()?.toIntOrNull() ?: 1

        when (finalByte) {
            'A' -> cursorRow = (cursorRow - n.coerceAtLeast(1)).coerceAtLeast(0)
            'B' -> {
                cursorRow += n.coerceAtLeast(1)
                ensureLine(cursorRow)
            }
            'C' -> cursorCol += n.coerceAtLeast(1)
            'D' -> cursorCol = (cursorCol - n.coerceAtLeast(1)).coerceAtLeast(0)
            'G' -> cursorCol = ((parts.firstOrNull()?.toIntOrNull() ?: 1) - 1).coerceAtLeast(0)
            'H', 'f' -> {
                val row = ((parts.getOrNull(0)?.toIntOrNull() ?: 1) - 1).coerceAtLeast(0)
                val col = ((parts.getOrNull(1)?.toIntOrNull() ?: 1) - 1).coerceAtLeast(0)
                cursorRow = row
                cursorCol = col
                ensureLine(cursorRow)
            }
            'K' -> {
                ensureLine(cursorRow)
                val line = lines[cursorRow]
                val mode = parts.firstOrNull()?.toIntOrNull() ?: 0
                when (mode) {
                    0 -> if (cursorCol < line.size) line.subList(cursorCol, line.size).clear()
                    1 -> for (i in 0 until cursorCol.coerceAtMost(line.size)) {
                        line[i] = Cell(' ', defaultFg, false)
                    }
                    2 -> line.clear()
                }
            }
            'J' -> {
                val mode = parts.firstOrNull()?.toIntOrNull() ?: 0
                if (mode == 2 || mode == 3) {
                    lines.clear()
                    lines.add(ArrayList())
                    cursorRow = 0
                    cursorCol = 0
                } else if (mode == 0) {
                    ensureLine(cursorRow)
                    val line = lines[cursorRow]
                    if (cursorCol < line.size) line.subList(cursorCol, line.size).clear()
                    if (cursorRow + 1 < lines.size) lines.subList(cursorRow + 1, lines.size).clear()
                }
            }
            'P' -> {
                ensureLine(cursorRow)
                val line = lines[cursorRow]
                val count = n.coerceAtLeast(1)
                repeat(count) {
                    if (cursorCol < line.size) line.removeAt(cursorCol)
                }
            }
            'm' -> handleSgr(parts)
        }
    }

    private fun handleSgr(parts: List<String>) {
        if (parts.isEmpty()) {
            currentFg = defaultFg
            currentBold = false
            return
        }
        for (p in parts) {
            when (val code = p.toIntOrNull() ?: 0) {
                0 -> {
                    currentFg = defaultFg
                    currentBold = false
                }
                1 -> currentBold = true
                22 -> currentBold = false
                39 -> currentFg = defaultFg
                30 -> currentFg = Color(0xFF484F58)
                31 -> currentFg = Color(0xFFFF6B6B)
                32 -> currentFg = Color(0xFF4ADE80)
                33 -> currentFg = Color(0xFFFACC15)
                34 -> currentFg = Color(0xFF60A5FA)
                35 -> currentFg = Color(0xFFC084FC)
                36 -> currentFg = Color(0xFF22D3EE)
                37 -> currentFg = Color(0xFFE6EDF3)
                90 -> currentFg = Color(0xFF8B949E)
                91 -> currentFg = Color(0xFFFF8787)
                92 -> currentFg = Color(0xFF86EFAC)
                93 -> currentFg = Color(0xFFFDE047)
                94 -> currentFg = Color(0xFF93C5FD)
                95 -> currentFg = Color(0xFFD8B4FE)
                96 -> currentFg = Color(0xFF67E8F9)
                97 -> currentFg = Color(0xFFFFFFFF)
                else -> if (code in 30..37) currentFg = defaultFg
            }
        }
    }

    private fun ensureLine(row: Int) {
        while (lines.size <= row) lines.add(ArrayList())
        trimScrollback()
    }

    private fun trimScrollback() {
        while (lines.size > maxLines) {
            lines.removeAt(0)
            if (cursorRow > 0) cursorRow -= 1
        }
    }

    @Synchronized
    fun clear() {
        lines.clear()
        lines.add(ArrayList())
        cursorRow = 0
        cursorCol = 0
        currentFg = defaultFg
        currentBold = false
    }

    @Synchronized
    fun toPlainText(): String = buildString {
        lines.forEachIndexed { idx, line ->
            for (c in line) append(c.ch)
            if (idx < lines.lastIndex) append('\n')
        }
    }

    @Synchronized
    fun toAnnotatedString(): AnnotatedString = buildAnnotatedString {
        lines.forEachIndexed { rowIdx, line ->
            var spanStart = 0
            var i = 0
            while (i < line.size) {
                val styleFg = line[i].fg
                val styleBold = line[i].bold
                var j = i + 1
                while (j < line.size && line[j].fg == styleFg && line[j].bold == styleBold) {
                    j += 1
                }
                val chunk = buildString(j - i) {
                    for (k in i until j) append(line[k].ch)
                }
                spanStart = length
                append(chunk)
                addStyle(
                    SpanStyle(
                        color = styleFg,
                        fontWeight = if (styleBold) FontWeight.SemiBold else FontWeight.Normal
                    ),
                    spanStart,
                    length
                )
                i = j
            }
            if (rowIdx < lines.lastIndex) append('\n')
        }
    }
}
