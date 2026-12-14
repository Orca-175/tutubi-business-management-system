// The whole animals the business buys for butchering (non-pre-cut purchases).
//
// For non-pre-cut purchases and supply orders, an item's productId holds a
// raw material's id and its productName holds the raw material's name.
//
// If this list moves to a Firestore collection later, use these ids as the
// document IDs so that existing purchases keep pointing at the right raw
// material.
export const rawMaterials = [
  { id: 'whole-chicken', name: 'Whole chicken' },
  { id: 'whole-cow', name: 'Whole cow' },
  { id: 'whole-pig', name: 'Whole pig' },
] as const;

export type RawMaterialId = typeof rawMaterials[number]['id'];
