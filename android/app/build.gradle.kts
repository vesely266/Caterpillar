plugins { id("com.android.application") }
android {
    namespace = "cz.caterpillar"
    compileSdk = 34
    defaultConfig {
        applicationId = "cz.caterpillar.hra"
        minSdk = 24
        targetSdk = 34
        versionCode = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()
        versionName = "1." + (System.getenv("GITHUB_RUN_NUMBER") ?: "1")
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}
