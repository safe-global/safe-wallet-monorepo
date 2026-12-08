const { withPodfile } = require('expo/config-plugins')
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode')

/**
 * Raises IPHONEOS_DEPLOYMENT_TARGET of every Pods target to the app deployment target.
 *
 * react_native_post_install only updates the native pod targets. Resource bundle targets
 * (e.g. "KSCrash-KSCrashRecordingCore") keep the old value from their podspec (9.0, 12.0).
 * Xcode 27 rejects deployment targets below iOS 15.0, so these targets fail to build.
 */
const POST_INSTALL_FIX = `    min_ios_version = podfile_properties['ios.deploymentTarget'] || '15.1'
    installer.pods_project.targets.each do |target|
      target.build_configurations.each do |build_config|
        current_version = build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET']
        too_old = current_version.nil? ||
          Gem::Version.new(current_version) < Gem::Version.new(min_ios_version)
        if too_old
          build_config.build_settings['IPHONEOS_DEPLOYMENT_TARGET'] = min_ios_version
        end
      end
    end`

module.exports = function withPodsDeploymentTarget(config) {
  return withPodfile(config, (config) => {
    const result = mergeContents({
      tag: 'safe-pods-deployment-target',
      src: config.modResults.contents,
      newSrc: POST_INSTALL_FIX,
      anchor: /post_install do \|installer\|/,
      offset: 1,
      comment: '#',
    })

    if (!result.didMerge && !result.didClear) {
      throw new Error(
        'withPodsDeploymentTarget: could not find "post_install do |installer|" in the Podfile. ' +
          'Update the anchor in apps/mobile/expo-plugins/withPodsDeploymentTarget.js.',
      )
    }

    config.modResults.contents = result.contents
    return config
  })
}
