import type { Product } from "./types";

export interface OutfitSelection {
  productId: string;
  color?: string;
  size?: string;
}

export function outfitImage(product: Product, color?: string): string {
  const images = product.outfit?.images;
  return (color ? images?.[color] : undefined) || images?.[""] || product.images[0] || "/placeholder.svg";
}

export function outfitTotal(selections: OutfitSelection[], products: Product[]): number {
  return selections.reduce((total, selection) => {
    const product = products.find((item) => item.id === selection.productId);
    return total + (product?.price ?? 0);
  }, 0);
}

export function toggleOutfitProduct(
  selections: OutfitSelection[],
  product: Product,
): OutfitSelection[] {
  if (selections.some((item) => item.productId === product.id)) {
    return selections.filter((item) => item.productId !== product.id);
  }
  return [
    ...selections,
    {
      productId: product.id,
      color: product.variants.colors[0],
      size: product.variants.sizes[0],
    },
  ];
}
