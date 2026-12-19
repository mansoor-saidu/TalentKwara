package ng.talentkwara.share

import android.app.Activity
import android.os.Bundle
import android.content.Intent
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebResourceRequest
import android.net.Uri
import android.widget.TextView
import java.net.URLEncoder

class ShareActivity : Activity() {
    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        // Define this string resource in your signed host application.
        val resource = resources.getIdentifier("talentkwara_base_url", "string", packageName)
        val base = if (resource != 0) getString(resource) else ""
        if (!base.startsWith("https://")) {
            setContentView(TextView(this).apply { text = "Configure the TalentKwara HTTPS host before using Share to save." })
            return
        }
        val shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString()?.take(50000) ?: ""
        val title = intent.getStringExtra(Intent.EXTRA_SUBJECT)?.take(200) ?: "Shared job"
        val body = "title=${encode(title)}&text=${encode(shared)}"
        setContentView(WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val allowed = Uri.parse(base)
                    return request.url.scheme != "https" || request.url.host != allowed.host || (if (request.url.port == -1) 443 else request.url.port) != (if (allowed.port == -1) 443 else allowed.port)
                }
            }
            if (intent.action == Intent.ACTION_SEND) postUrl(base.trimEnd('/') + "/share", body.toByteArray(Charsets.UTF_8))
            else loadUrl(base)
        })
    }
    private fun encode(value: String) = URLEncoder.encode(value, "UTF-8")
}
