package com.infin8.termux.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.infin8.termux.core.BootstrapInstaller
import com.infin8.termux.core.BootstrapState
import com.infin8.termux.core.StorageAccessHelper
import com.infin8.termux.core.TermuxPaths
import kotlinx.coroutines.launch
import java.io.File

@Composable
fun StorageScreen() {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var bootstrapState by remember { mutableStateOf(BootstrapInstaller.inspect(context)) }
    var linkedFolder by remember { mutableStateOf(StorageAccessHelper.describePersistedFolder(context)) }

    val prefix = TermuxPaths.prefixDir(context)
    val sourcesFile = File(prefix, "etc/apt/sources.list")
    val aptConfFile = File(prefix, "etc/apt/apt.conf")
    val certFile = File(prefix, "etc/tls/cert.pem")
    val dpkgStatus = File(prefix, "var/lib/dpkg/status")

    val folderPicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri: Uri? ->
        if (uri != null) {
            StorageAccessHelper.persistTreePermission(context, uri)
            linkedFolder = StorageAccessHelper.describePersistedFolder(context)
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E1013), RoundedCornerShape(6.dp))
                .border(1.dp, Color(0xFF1F2227), RoundedCornerShape(6.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            Text("Private Linux Filesystem", color = Color(0xFFF1F3F5), fontSize = 14.sp)
            Text("PREFIX: ${prefix.absolutePath}", color = Color(0xFF9CA3AF), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            Text("HOME: ${TermuxPaths.homeDir(context).absolutePath}", color = Color(0xFF9CA3AF), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            when (val s = bootstrapState) {
                is BootstrapState.NotInstalled -> {
                    Text("Bootstrap not installed yet.", color = Color(0xFFFACC15), fontSize = 12.sp)
                    Button(
                        onClick = {
                            scope.launch {
                                bootstrapState = BootstrapState.Installing("Starting...", 0.05f)
                                bootstrapState = BootstrapInstaller.downloadAndInstall(context) { stage, prog ->
                                    bootstrapState = BootstrapState.Installing(stage, prog)
                                }
                            }
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFE5E8EC), contentColor = Color.Black)
                    ) {
                        Text("Install ARM64 Bootstrap")
                    }
                }
                is BootstrapState.Installing -> {
                    Text(s.stage, color = Color(0xFFF1F3F5), fontSize = 12.sp)
                    LinearProgressIndicator(progress = { s.progress }, modifier = Modifier.fillMaxWidth())
                }
                is BootstrapState.Ready -> {
                    Text("Ready · ${s.bashPath} (${s.fileCount} bin entries)", color = Color(0xFF4ADE80), fontSize = 12.sp, fontFamily = FontFamily.Monospace)
                }
                is BootstrapState.Error -> {
                    Text(s.message, color = Color(0xFFFF6B6B), fontSize = 12.sp)
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E1013), RoundedCornerShape(6.dp))
                .border(1.dp, Color(0xFF1F2227), RoundedCornerShape(6.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp)
        ) {
            val prootReadiness = remember { com.infin8.termux.core.PrefixIsolationManager.inspectReadiness(context) }
            Text("Prefix Compatibility & pkg update Diagnostics", color = Color(0xFFF1F3F5), fontSize = 14.sp)
            Text("apt.conf: ${if (aptConfFile.exists()) "present" else "missing"}", color = Color(0xFFD1D5DB), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            Text("sources.list: ${if (sourcesFile.exists()) "present" else "missing"}", color = Color(0xFFD1D5DB), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            Text("TLS cert.pem: ${if (certFile.exists()) "present" else "missing"}", color = Color(0xFFD1D5DB), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            Text("dpkg/status: ${if (dpkgStatus.exists()) "present" else "missing"}", color = Color(0xFFD1D5DB), fontSize = 11.sp, fontFamily = FontFamily.Monospace)
            Text(
                "proot sandbox: ${if (prootReadiness.ready) "READY (Option B bundled)" else prootReadiness.detail}",
                color = if (prootReadiness.ready) Color(0xFF4ADE80) else Color(0xFFFACC15),
                fontSize = 11.sp,
                fontFamily = FontFamily.Monospace
            )
            Text(
                "libs: proot=${prootReadiness.prootBinary != null} loader=${prootReadiness.loaderBinary != null} shmem=${prootReadiness.shmemLib != null} talloc=${prootReadiness.tallocLib != null} link=${prootReadiness.tallocSonameLink != null}",
                color = Color(0xFF9CA3AF),
                fontSize = 10.sp,
                fontFamily = FontFamily.Monospace
            )
            Text(
                "Upstream bootstrap binaries hardcode DT_RUNPATH=/data/data/com.termux/files/usr/lib (31 bytes vs 38 bytes for com.infin8.termux). Option B bind-mounts com.infin8.termux private storage to /data/data/com.termux/files/* without fake-root (-0).",
                color = Color(0xFF9CA3AF),
                fontSize = 11.sp,
                modifier = Modifier.padding(top = 4.dp)
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(Color(0xFF0E1013), RoundedCornerShape(6.dp))
                .border(1.dp, Color(0xFF1F2227), RoundedCornerShape(6.dp))
                .padding(14.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("Scoped Storage Access (SAF)", color = Color(0xFFF1F3F5), fontSize = 14.sp)
            Text(
                linkedFolder?.let { "Linked folder: $it" } ?: "No external folder granted. Linux data remains isolated in private app storage.",
                color = Color(0xFF9CA3AF),
                fontSize = 12.sp
            )
            OutlinedButton(onClick = { folderPicker.launch(null) }) {
                Text("Grant Folder Access", color = Color(0xFFF1F3F5))
            }
        }
    }
}
