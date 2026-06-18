const nextConfig = {
  experimental: {
    serverComponentsExternalPackages: ['fluent-ffmpeg', 'ffmpeg-static', 'ffprobe-static'],
  },
  images: { unoptimized: true },
};
module.exports = nextConfig;
