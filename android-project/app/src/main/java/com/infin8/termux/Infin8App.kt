package com.infin8.termux

import android.app.Application
import com.infin8.termux.core.TermuxPaths

class Infin8App : Application() {
    override fun onCreate() {
        super.onCreate()
        TermuxPaths.ensureBaseDirectories(this)
    }
}
