// The site's registered capability: the in-browser cloth swap.
import type { CapabilityContract, CapabilityRunner } from "./capability-runtime";
import { fitGarment } from "./swap-engine";

export const capabilityContracts: CapabilityContract[] = [];

export const capabilityRunners: Record<string, CapabilityRunner> = {
  "swap-in-browser": async (values, context) => {
    const one = (v: unknown): File | null => (Array.isArray(v) ? v[0] : v instanceof File ? v : null);
    const person = one(values.person);
    const garment = one(values.garment);
    if (!person || !garment) return { status: "error", message: "Both pictures are needed." };
    const out = await fitGarment(person, garment, {
      scale: Number(context.params.scale ?? 100) / 100,
      alpha: Number(context.params.alpha ?? 70) / 100,
      hue: Number(context.params.hue ?? 0),
    });
    return { status: "success", file: { url: out.url, name: "cloth-swap.png", bytes: 0, mimeType: "image/png" } };
  },
};

export function capabilityById(id?: string): CapabilityContract | undefined {
  return id ? capabilityContracts.find((contract) => contract.id === id) : undefined;
}
