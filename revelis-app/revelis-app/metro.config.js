const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Override expo-linear-gradient with a pure-JS shim.
// extraNodeModules only works for missing modules; resolveRequest intercepts existing ones.
const linearGradientShim = path.resolve(__dirname, 'src/shims/expo-linear-gradient.tsx');
const originalResolveRequest = config.resolver?.resolveRequest;
config.resolver = config.resolver ?? {};
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'expo-linear-gradient') {
    return { filePath: linearGradientShim, type: 'sourceFile' };
  }
  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: './global.css' });
