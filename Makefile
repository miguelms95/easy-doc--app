.DEFAULT_GOAL := help

ANDROID_HOME ?= $(HOME)/Library/Android/sdk
export ANDROID_HOME

# Which platform "make run" starts: ios or android
PLATFORM ?= ios
APK := $(HOME)/Downloads/EasyDoc-arm64.apk

.PHONY: help install run ios android typecheck test check apk clean

help: ## Show this help
	@awk -F':.*## ' '/^[a-z]+:.*## / { printf "  make %-10s %s\n", $$1, $$2 }' $(MAKEFILE_LIST)

install: ## Install dependencies
	pnpm install

run: $(PLATFORM) ## Run the app (PLATFORM=ios|android, default ios)

ios: ## Build and run on iOS
	pnpm exec expo run:ios

android: ## Build and run on Android
	pnpm exec expo run:android

typecheck: ## Check TypeScript types
	pnpm typecheck

test: ## Test PDF writing
	pnpm test

check: typecheck test ## Run all checks

apk: ## Build a release APK and copy it to Downloads
	pnpm exec expo prebuild -p android
	cd android && ./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
	cp android/app/build/outputs/apk/release/app-release.apk "$(APK)"
	@echo "APK: $(APK)"

clean: ## Delete the generated native folders
	rm -rf ios android modules/*/android/build
