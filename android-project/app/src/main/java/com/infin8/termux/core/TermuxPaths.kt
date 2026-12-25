package com.infin8.termux.core

import android.content.Context
import java.io.File

object TermuxPaths {
    const val PACKAGE_ID = "com.infin8.termux"

    fun filesDir(context: Context): File = context.filesDir

    fun prefixDir(context: Context): File = File(context.filesDir, "usr")

    fun binDir(context: Context): File = File(prefixDir(context), "bin")

    fun libDir(context: Context): File = File(prefixDir(context), "lib")

    fun tmpDir(context: Context): File = File(prefixDir(context), "tmp")

    fun homeDir(context: Context): File = File(context.filesDir, "home")

    fun stagingPrefixDir(context: Context): File = File(context.filesDir, "usr-staging")

    fun ensureBaseDirectories(context: Context) {
        homeDir(context).mkdirs()
        tmpDir(context).mkdirs()
    }
}
