#!/bin/sh
set -eu
RUN_PROJECT_ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
RUN_UNITY_ANDROID=/Applications/Unity/Hub/Editor/6000.5.2f1/PlaybackEngines/AndroidPlayer
if [ -z "${JAVA_HOME:-}" ] && [ -d "$RUN_UNITY_ANDROID/OpenJDK" ]; then export JAVA_HOME="$RUN_UNITY_ANDROID/OpenJDK"; fi
if [ -z "${ANDROID_HOME:-}" ] && [ -d "$RUN_UNITY_ANDROID/SDK" ]; then export ANDROID_HOME="$RUN_UNITY_ANDROID/SDK"; fi
export GRADLE_USER_HOME="${GRADLE_USER_HOME:-$RUN_PROJECT_ROOT/android/.gradle-user}"
cd "$RUN_PROJECT_ROOT/android"
if [ "$#" -eq 0 ]; then set -- :app:assembleMagicDebug :app:assembleKidsDebug; fi
if command -v gradle >/dev/null 2>&1; then exec gradle --no-daemon "$@"; fi
if [ -f "$RUN_UNITY_ANDROID/Tools/gradle/lib/gradle-launcher-9.1.0.jar" ]; then
    exec "$JAVA_HOME/bin/java" -classpath "$RUN_UNITY_ANDROID/Tools/gradle/lib/*" org.gradle.launcher.GradleMain --no-daemon "$@"
fi
echo 'JDK 17, Gradle 9.1 ve Android SDK 36 gerekiyor. Android Studio ile android/ klasörünü açabilirsin.' >&2
exit 1
