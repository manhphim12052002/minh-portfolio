/**
 * Tools named on project cards and work entries, with their real logos
 * (fetched by the design-taste-frontend icon resolver into public/icons; credits in public/icons/icons-credits.json).
 * `ink` marks a black logo that needs inverting in dark mode; `dim` a dark-coloured one shown as a light mark there.
 */
export type Tool = { name: string; icon?: string; ink?: boolean; dim?: boolean };

export const TOOLS: Record<string, Tool> = {
  kafka: { name: "Kafka", icon: "/icons/kafka-icon.svg", ink: true },
  kubernetes: { name: "Kubernetes", icon: "/icons/kubernetes.svg" },
  helm: { name: "Helm", icon: "/icons/helm.svg", dim: true },
  azure: { name: "Azure", icon: "/icons/microsoft-azure.svg" },
  vue: { name: "Vue.js", icon: "/icons/vue.svg" },
  capacitor: { name: "Capacitor", icon: "/icons/capacitorjs-icon.svg" },
  react: { name: "React", icon: "/icons/react.svg" },
  spring: { name: "Spring Boot", icon: "/icons/spring-icon.svg" },
  swift: { name: "Swift", icon: "/icons/swift.svg" },
  workers: { name: "Cloudflare Workers", icon: "/icons/cloudflare-workers-icon.svg" },
  supabase: { name: "Supabase", icon: "/icons/supabase-icon.svg" },
  nextjs: { name: "Next.js", icon: "/icons/nextjs-icon.svg", ink: true },
  typescript: { name: "TypeScript", icon: "/icons/typescript-icon.svg" },
  payload: { name: "Payload" },
  ffmpeg: { name: "ffmpeg" },
  "stable-diffusion": { name: "Stable Diffusion" },
};

export function tool(id: string): Tool {
  return TOOLS[id] ?? { name: id };
}
