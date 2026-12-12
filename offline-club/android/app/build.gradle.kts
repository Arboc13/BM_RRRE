import java.util.Properties

plugins {
    id("com.android.application")
}

// The Supabase URL and anon key come from local.properties (never committed):
//   offlineclub.supabaseUrl=https://<project>.supabase.co
//   offlineclub.supabaseAnonKey=<anon key>
// The anon key is public by design; the service-role key must never be put here.
val localProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) f.inputStream().use { load(it) }
}
fun localProp(name: String): String = (localProps.getProperty(name) ?: "").replace("\"", "")
// The site the app shows (WebActivity); override with offlineclub.siteUrl=https://... for a preview deploy.
val siteUrl = localProp("offlineclub.siteUrl").ifEmpty { "https://outthere-three.vercel.app" }

android {
    namespace = "ro.offlineclub.collector"
    compileSdk = 36

    defaultConfig {
        applicationId = "ro.outthere.collector"
        minSdk = 26
        targetSdk = 36
        versionCode = 3
        versionName = "0.3.0"
        buildConfigField("String", "SUPABASE_URL", "\"${localProp("offlineclub.supabaseUrl")}\"")
        buildConfigField("String", "SITE_URL", "\"$siteUrl\"")
        buildConfigField("String", "SUPABASE_ANON_KEY", "\"${localProp("offlineclub.supabaseAnonKey")}\"")
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // The only library: runs the hourly upload in the background (approved by the team lead).
    implementation("androidx.work:work-runtime:2.11.2")
}
