# The City Is Silent — Android
Тестовая сборка: Gradle assembleDebug, пакет studio.varden.cityissilent.test. Только для тестирования.
Релиз: studio.varden.cityissilent, Gradle assembleRelease. Для RuStore требуется постоянный закрытый ключ, НЕ отладочная подпись.
GitHub Actions: Android APK → Run workflow (или push). Для подписанной версии задайте секреты ANDROID_KEYSTORE_BASE64, ANDROID_STORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD в Settings → Secrets and variables → Actions. Не публикуйте ключ, пароль или содержимое keystore. Храните резервную копию ключа в защищённом месте. Без секретов workflow выдаёт только тестовый APK. Тестовая и магазинная версии могут стоять одновременно, их сохранения раздельны.
Игра полностью находится внутри APK; интернет для запуска не требуется. Android 6.0+ с актуальным Android System WebView. События отключены. Реальные платежи отсутствуют.
