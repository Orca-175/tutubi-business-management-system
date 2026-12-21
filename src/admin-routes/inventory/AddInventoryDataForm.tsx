import type { InventoryEntry, InventoryEntryData, Product, Supplier } from 'shared/interfaces/firestore-collections';

import { addDoc, collection, doc, getDoc, getDocs, Timestamp } from 'firebase/firestore';
import { type RefObject, useContext, useEffect, useState } from 'react';
import { getExpiresAtMillis } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { InputsGroupsConfig } from '../../components/InputForms/DataFormProps';
import type { FormMessage } from '../../interfaces/FormMessage';

import { DataForm } from '../../components/InputForms/DataForm';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { db } from '../../firebase/firebase';

interface Props {
  formRef: RefObject<HTMLDialogElement>;
  inputsGroups: InputsGroupsConfig<InventoryEntry>;
}

export function AddInventoryDataForm({
  formRef,
  inputsGroups,
}: Props) {
  const [inventoryEntry, setInventoryEntry] = useState<InventoryEntry>({
    batchNumber: '',
    createdAt: Timestamp.now(),
    currentQuantity: 0,
    expiresAt: Timestamp.now(),
    outgoingQuantity: 0,
    productId: '',
    productName: '',
    reservedQuantity: 0,
    shelfLife: 0,
    supplierId: '',
    supplierName: '',
  });
  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  return (
    <DataForm
      data={inventoryEntry}
      formMessage={formMessage}
      formRef={formRef}
      heading={'Add inventory entry'}
      inputsGroups={inputsGroups}
      onSubmit={async () => {
        try {
          for (const [key, value] of Object.entries(inventoryEntry)) {
            if (
              key === 'createdAt' ||
              key === 'outgoingQuantity' ||
              key === 'productName' ||
              key === 'shelfLife' ||
              key === 'supplierName'
            ) {
              continue;
            } else if (value === '' || value === '0') {
              throw new Error('Please fill out all fields');
            }
          }

          const productDoc = await getDoc(
            doc(db, collections.products, inventoryEntry.productId)
              .withConverter(getCollectionConverter<Product>()),
          );
          const productData = productDoc.exists && productDoc.data();

          const supplierDoc = await getDoc(
            doc(db, collections.suppliers, inventoryEntry.supplierId)
              .withConverter(getCollectionConverter<Supplier>()),
          );
          const supplierData = supplierDoc.exists && supplierDoc.data();

          const expiresAt = Timestamp.fromMillis(
            getExpiresAtMillis(inventoryEntry.createdAt.toMillis(), productData.shelfLife),
          );

          await addDoc(
            collection(db, collections.inventory)
              .withConverter(getCollectionConverter<InventoryEntry>()),
            {
              batchNumber: inventoryEntry.batchNumber,
              createdAt: inventoryEntry.createdAt,
              currentQuantity: inventoryEntry.currentQuantity,
              expiresAt: expiresAt,
              outgoingQuantity: 0,
              productId: productDoc.id,
              productName: productData.name,
              reservedQuantity: 0,
              shelfLife: productData.shelfLife,
              supplierId: supplierDoc.id,
              supplierName: supplierData.businessName,
            },
          );
          setFormMessage({ message: 'Data added successfully!', type: 'success' });
          refreshPage();
        } catch (error) {
          setFormMessage({ message: error.message, type: 'error' });
        }
      }}
      setData={setInventoryEntry}
    />
  );
}

