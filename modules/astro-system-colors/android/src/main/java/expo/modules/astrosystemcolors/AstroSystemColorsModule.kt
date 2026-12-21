package expo.modules.astrosystemcolors

import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Palette « Material You » du téléphone (Android 12 et plus) : cinq gammes de
 * teintes calculées par Android à partir du fond d'écran ou de la couleur choisie
 * dans « Fond d'écran et style ». Lecture seule, rien n'est envoyé nulle part.
 */
class AstroSystemColorsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AstroSystemColors")

    // { accent1: { "0": "#FFFFFF", "10": …, "1000": "#000000" }, accent2, accent3, neutral1, neutral2 }
    // ou null avant Android 12.
    Function("getPalette") {
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@Function null
      val context = appContext.reactContext ?: return@Function null
      PALETTES.mapValues { (_, tones) ->
        tones.mapValues { (_, id) -> String.format("#%06X", context.getColor(id) and 0xFFFFFF) }
      }
    }
  }

  companion object {
    private val TONES = listOf("0", "10", "50", "100", "200", "300", "400", "500", "600", "700", "800", "900", "1000")

    private val PALETTES: Map<String, Map<String, Int>> = mapOf(
      "accent1" to tones(
        android.R.color.system_accent1_0, android.R.color.system_accent1_10, android.R.color.system_accent1_50,
        android.R.color.system_accent1_100, android.R.color.system_accent1_200, android.R.color.system_accent1_300,
        android.R.color.system_accent1_400, android.R.color.system_accent1_500, android.R.color.system_accent1_600,
        android.R.color.system_accent1_700, android.R.color.system_accent1_800, android.R.color.system_accent1_900,
        android.R.color.system_accent1_1000,
      ),
      "accent2" to tones(
        android.R.color.system_accent2_0, android.R.color.system_accent2_10, android.R.color.system_accent2_50,
        android.R.color.system_accent2_100, android.R.color.system_accent2_200, android.R.color.system_accent2_300,
        android.R.color.system_accent2_400, android.R.color.system_accent2_500, android.R.color.system_accent2_600,
        android.R.color.system_accent2_700, android.R.color.system_accent2_800, android.R.color.system_accent2_900,
        android.R.color.system_accent2_1000,
      ),
      "accent3" to tones(
        android.R.color.system_accent3_0, android.R.color.system_accent3_10, android.R.color.system_accent3_50,
        android.R.color.system_accent3_100, android.R.color.system_accent3_200, android.R.color.system_accent3_300,
        android.R.color.system_accent3_400, android.R.color.system_accent3_500, android.R.color.system_accent3_600,
        android.R.color.system_accent3_700, android.R.color.system_accent3_800, android.R.color.system_accent3_900,
        android.R.color.system_accent3_1000,
      ),
      "neutral1" to tones(
        android.R.color.system_neutral1_0, android.R.color.system_neutral1_10, android.R.color.system_neutral1_50,
        android.R.color.system_neutral1_100, android.R.color.system_neutral1_200, android.R.color.system_neutral1_300,
        android.R.color.system_neutral1_400, android.R.color.system_neutral1_500, android.R.color.system_neutral1_600,
        android.R.color.system_neutral1_700, android.R.color.system_neutral1_800, android.R.color.system_neutral1_900,
        android.R.color.system_neutral1_1000,
      ),
      "neutral2" to tones(
        android.R.color.system_neutral2_0, android.R.color.system_neutral2_10, android.R.color.system_neutral2_50,
        android.R.color.system_neutral2_100, android.R.color.system_neutral2_200, android.R.color.system_neutral2_300,
        android.R.color.system_neutral2_400, android.R.color.system_neutral2_500, android.R.color.system_neutral2_600,
        android.R.color.system_neutral2_700, android.R.color.system_neutral2_800, android.R.color.system_neutral2_900,
        android.R.color.system_neutral2_1000,
      ),
    )

    private fun tones(vararg ids: Int): Map<String, Int> = TONES.zip(ids.toList()).toMap()
  }
}
