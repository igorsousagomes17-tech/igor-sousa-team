package com.igorsousa.relogio

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.os.Bundle

/** O Health Connect abre esta tela quando a pessoa toca em "política de privacidade": abre a política no navegador. */
class PrivacidadeActivity : Activity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://igorsousa.com.br/privacidade/"))) } catch (_: Exception) {}
        finish()
    }
}
