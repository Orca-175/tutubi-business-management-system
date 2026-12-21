import { httpsCallable } from 'firebase/functions';

import { functions } from '../firebase';

export async function addSupplyOrderToInventory(supplyOrderId: string): Promise<void> {
  const addSupplyOrderToInventoryCallable = httpsCallable<{ supplyOrderId: string }, void>(functions, 'addSupplyOrderToInventory');

  await addSupplyOrderToInventoryCallable({ supplyOrderId });
}
