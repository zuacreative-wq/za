package com.infin8.termux.core

import android.content.Context
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

class SessionManager(private val context: Context) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var counter = 0

    private val _sessions = MutableStateFlow<List<TerminalSession>>(emptyList())
    val sessions: StateFlow<List<TerminalSession>> = _sessions

    private val _activeId = MutableStateFlow<String?>(null)
    val activeId: StateFlow<String?> = _activeId

    fun createSession(preferredShell: String = "auto"): TerminalSession {
        counter += 1
        val session = TerminalSession(
            initialTitle = "Session $counter",
            context = context,
            preferredShell = preferredShell,
            scope = scope
        )
        _sessions.value = _sessions.value + session
        _activeId.value = session.id
        session.start()
        return session
    }

    fun selectSession(id: String) {
        if (_sessions.value.any { it.id == id }) {
            _activeId.value = id
        }
    }

    fun closeSession(id: String) {
        val target = _sessions.value.firstOrNull { it.id == id } ?: return
        target.close()
        val remaining = _sessions.value.filterNot { it.id == id }
        _sessions.value = remaining
        if (_activeId.value == id) {
            _activeId.value = remaining.lastOrNull()?.id
        }
    }

    fun closeAll() {
        _sessions.value.forEach { it.close() }
        _sessions.value = emptyList()
        _activeId.value = null
    }
}
