plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "ng.talentkwara.share"
    compileSdk = 35
    defaultConfig {
        applicationId = "ng.talentkwara.career"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0"
        resValue("string", "talentkwara_base_url", providers.gradleProperty("talentkwaraBaseUrl").getOrElse(""))
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
