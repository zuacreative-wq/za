package com.infin8.termux.core

import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.documentfile.provider.DocumentFile

/**
 * Android scoped-storage helper using Storage Access Framework (SAF).
 * Never assumes unrestricted /sdcard access.
 */
object StorageAccessHelper {
    private const val PREFS_NAME = "infin8_storage_prefs"
    private const val KEY_TREE_URI = "saf_tree_uri"

    fun persistTreePermission(context: Context, uri: Uri) {
        val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
        context.contentResolver.takePersistableUriPermission(uri, flags)
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_TREE_URI, uri.toString())
            .apply()
    }

    fun getPersistedTreeUri(context: Context): Uri? {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_TREE_URI, null) ?: return null
        return Uri.parse(raw)
    }

    fun describePersistedFolder(context: Context): String? {
        val uri = getPersistedTreeUri(context) ?: return null
        return DocumentFile.fromTreeUri(context, uri)?.name ?: uri.toString()
    }

    fun revokePersistedTree(context: Context) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .remove(KEY_TREE_URI)
            .apply()
    }
}
