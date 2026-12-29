const { withPodfile, CodeGenerator } = require('expo/config-plugins')

// Xcode 27 rejects targets below iOS 15.0; react_native_post_install skips resource bundles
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
    config.modResults.contents = CodeGenerator.mergeContents({
      tag: 'safe-pods-deployment-target',
      src: config.modResults.contents,
      newSrc: POST_INSTALL_FIX,
      anchor: /post_install do \|installer\|/,
      offset: 1,
      comment: '#',
    }).contents
    return config
  })
}
