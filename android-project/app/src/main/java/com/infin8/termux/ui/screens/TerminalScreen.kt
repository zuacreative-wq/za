package com.infin8.termux.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.key.Key
import androidx.compose.ui.input.key.KeyEventType
import androidx.compose.ui.input.key.isAltPressed
import androidx.compose.ui.input.key.isCtrlPressed
import androidx.compose.ui.input.key.key
import androidx.compose.ui.input.key.onPreviewKeyEvent
import androidx.compose.ui.input.key.type
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.infin8.termux.core.TerminalSession
import com.infin8.termux.ui.components.ExtraKeysBar
import kotlinx.coroutines.launch

/**
 * Full-screen Termux-style terminal screen.
 *
 * Root-cause fix for invisible typed commands:
 * - Previously BasicTextField only wrote to the PTY on ImeAction.Send, hiding all typed
 *   characters until Enter was pressed.
 * - Now a zero-chrome sentinel BasicTextField streams EVERY keystroke, space, backspace (\x7f),
 *   Enter (\r), and IME commit immediately to the PTY master fd.
 * - No blind local echo is layered on top: the PTY slave line discipline (ECHO/ECHOE) echoes
 *   characters back through AnsiTerminalBuffer so every command appears immediately and exactly once.
 */
@Composable
fun TerminalScreen(
    session: TerminalSession?,
    fontSizeSp: Int,
    showExtraKeys: Boolean,
    onOpenMenu: () -> Unit
) {
    val sentinel = " "
    var fieldValue by remember {
        mutableStateOf(TextFieldValue(sentinel, selection = TextRange(sentinel.length)))
    }
    var ctrlActive by remember { mutableStateOf(false) }
    var altActive by remember { mutableStateOf(false) }
    val focusRequester = remember { FocusRequester() }
    val scrollState = rememberScrollState()
    val scope = rememberCoroutineScope()
    val density = LocalDensity.current

    fun sendWithModifiers(raw: String) {
        val s = session ?: return
        val transformed = when {
            ctrlActive && raw.length == 1 -> {
                val c = raw[0].lowercaseChar()
                when (c) {
                    in 'a'..'z' -> ((c - 'a') + 1).toChar().toString()
                    '[' -> "\u001b"
                    '\\' -> "\u001c"
                    ']' -> "\u001d"
                    else -> raw
                }
            }
            altActive -> "\u001b$raw"
            else -> raw
        }
        s.write(transformed)
        ctrlActive = false
        altActive = false
    }

    LaunchedEffect(session?.id) {
        focusRequester.requestFocus()
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .imePadding()
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null
                ) {
                    focusRequester.requestFocus()
                }
        ) {
            val charWidthPx = with(density) { (fontSizeSp * 0.6f).sp.toPx() }.coerceAtLeast(1f)
            val lineHeightPx = with(density) { (fontSizeSp * 1.38f).sp.toPx() }.coerceAtLeast(1f)
            val widthPx = with(density) { maxWidth.toPx() }
            val heightPx = with(density) { maxHeight.toPx() }
            val cols = ((widthPx - 16f) / charWidthPx).toInt().coerceAtLeast(24)
            val rows = ((heightPx - 12f) / lineHeightPx).toInt().coerceAtLeast(8)

            LaunchedEffect(session?.id, cols, rows) {
                session?.resize(rows, cols)
            }

            if (session == null) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Text(
                        "No active session. Open menu to start a shell.",
                        color = Color(0xFF9CA3AF),
                        fontFamily = FontFamily.Monospace,
                        fontSize = 13.sp
                    )
                }
            } else {
                val rendered by session.rendered.collectAsState()
                val version by session.version.collectAsState()

                LaunchedEffect(version) {
                    scrollState.scrollTo(scrollState.maxValue)
                }

                // Invisible direct-to-PTY IME sink (handles soft keyboard typing, spaces, backspace, Enter)
                BasicTextField(
                    value = fieldValue,
                    onValueChange = { next ->
                        // Ignore intermediate IME composition until committed
                        if (next.composition != null) {
                            fieldValue = next
                            return@BasicTextField
                        }
                        val nextText = next.text
                        when {
                            nextText.isEmpty() -> {
                                // User tapped Backspace deleting sentinel space
                                sendWithModifiers("\u007f")
                            }
                            nextText.startsWith(sentinel) -> {
                                val added = nextText.removePrefix(sentinel)
                                if (added.isNotEmpty()) {
                                    sendWithModifiers(added.replace('\n', '\r'))
                                }
                            }
                            nextText.length < sentinel.length -> {
                                sendWithModifiers("\u007f")
                            }
                            else -> {
                                sendWithModifiers(nextText.replace('\n', '\r'))
                            }
                        }
                        fieldValue = TextFieldValue(sentinel, selection = TextRange(sentinel.length))
                    },
                    modifier = Modifier
                        .size(1.dp)
                        .alpha(0f)
                        .focusRequester(focusRequester)
                        .onPreviewKeyEvent { event ->
                            if (event.type != KeyEventType.KeyDown) return@onPreviewKeyEvent false
                            when (event.key) {
                                Key.Backspace -> { sendWithModifiers("\u007f"); true }
                                Key.Enter, Key.NumPadEnter -> { sendWithModifiers("\r"); true }
                                Key.Tab -> { sendWithModifiers("\t"); true }
                                Key.Escape -> { session.write("\u001b"); true }
                                Key.DirectionUp -> { session.write("\u001b[A"); true }
                                Key.DirectionDown -> { session.write("\u001b[B"); true }
                                Key.DirectionRight -> { session.write("\u001b[C"); true }
                                Key.DirectionLeft -> { session.write("\u001b[D"); true }
                                Key.MoveHome -> { session.write("\u001b[H"); true }
                                Key.MoveEnd -> { session.write("\u001b[F"); true }
                                Key.PageUp -> {
                                    scope.launch {
                                        scrollState.scrollTo((scrollState.value - 360).coerceAtLeast(0))
                                    }
                                    session.write("\u001b[5~")
                                    true
                                }
                                Key.PageDown -> {
                                    scope.launch {
                                        scrollState.scrollTo((scrollState.value + 360).coerceAtMost(scrollState.maxValue))
                                    }
                                    session.write("\u001b[6~")
                                    true
                                }
                                else -> {
                                    if (event.isCtrlPressed || event.isAltPressed) {
                                        false
                                    } else {
                                        false
                                    }
                                }
                            }
                        },
                    keyboardOptions = KeyboardOptions(
                        capitalization = KeyboardCapitalization.None,
                        autoCorrectEnabled = false,
                        keyboardType = KeyboardType.Ascii,
                        imeAction = ImeAction.None
                    ),
                    textStyle = TextStyle(color = Color.Transparent)
                )

                // Full-screen ANSI terminal output with long-press text selection
                SelectionContainer(
                    modifier = Modifier
                        .fillMaxSize()
                        .verticalScroll(scrollState)
                        .padding(horizontal = 8.dp, vertical = 6.dp)
                ) {
                    Text(
                        text = if (rendered.isNotEmpty()) rendered else androidx.compose.ui.text.AnnotatedString(""),
                        color = Color(0xFFE6EDF3),
                        fontFamily = FontFamily.Monospace,
                        fontSize = fontSizeSp.sp,
                        lineHeight = (fontSizeSp * 1.38f).sp
                    )
                }
            }

            // Minimal Termux-style menu handle (no dashboard chrome or space-wasting header)
            IconButton(
                onClick = onOpenMenu,
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(4.dp)
                    .size(36.dp)
                    .alpha(0.55f)
            ) {
                Icon(
                    imageVector = Icons.Outlined.Menu,
                    contentDescription = "Open sessions menu",
                    tint = Color(0xFFD1D5DB)
                )
            }
        }

        if (showExtraKeys && session != null) {
            ExtraKeysBar(
                ctrlActive = ctrlActive,
                altActive = altActive,
                onToggleCtrl = { ctrlActive = !ctrlActive },
                onToggleAlt = { altActive = !altActive },
                onSendSequence = { seq ->
                    when (seq) {
                        "\u001b[5~" -> scope.launch {
                            scrollState.scrollTo((scrollState.value - 360).coerceAtLeast(0))
                        }
                        "\u001b[6~" -> scope.launch {
                            scrollState.scrollTo((scrollState.value + 360).coerceAtMost(scrollState.maxValue))
                        }
                    }
                    session.write(seq)
                    ctrlActive = false
                    altActive = false
                    focusRequester.requestFocus()
                }
            )
        }
    }
}
