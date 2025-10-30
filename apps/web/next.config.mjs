/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@monolith/editor', '@monolith/markdown']
};

export default nextConfig;
