import type { RefObject } from 'react';
import type { Product, ProductData, YieldEntry, YieldEntryData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { collection, doc, getDocs, orderBy, query, runTransaction } from 'firebase/firestore';
import { Fragment, useContext, useEffect, useState } from 'react';
import { roundKg } from 'shared/helpers';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FormMessage } from '../../interfaces/FormMessage';

import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { productConverter } from '../../firebase/converters/collectionConverters';
import { db } from '../../firebase/firebase';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { formatPeso } from '../../utils/helpers/formatting';
import styles from './Yield.module.scss';

interface Props {
  cleanupDataForDialogs?: () => void;
  formRef: RefObject<HTMLDialogElement>;
  yieldEntry: YieldEntryData;
}

interface YieldInputRow {
  key: string;
  productId: string;
  quantity: string; // Kept as a string so decimals can be typed naturally
}

const round = (value: number, decimals = 2) => {
  const factor = 10 ** decimals;

  return Math.round(value * factor) / factor;
};

export function EditYieldForm({
  cleanupDataForDialogs,
  formRef,
  yieldEntry,
}: Props) {
  const createEmptyRow = (): YieldInputRow => ({
    key: crypto.randomUUID(),
    productId: '',
    quantity: '',
  });

  // Starts with the entry's current yield list, or one empty row for a new entry
  const [rows, setRows] = useState<YieldInputRow[]>(() =>
    yieldEntry.yieldList.length > 0 ?
      yieldEntry.yieldList.map(item => ({
        key: crypto.randomUUID(),
        productId: item.productId,
        quantity: String(item.quantity),
      })) :
      [createEmptyRow()],
  );

  const [products, setProducts] = useState<ProductData[]>([]);

  const [formMessage, setFormMessage] = useState<FormMessage>({ message: '', type: '' });

  const { refreshPage } = useContext(TabledPageContext);

  useEffect(() => {
    async function getProducts() {
      const docs = (await getDocs(query(
        collection(db, collections.products)
          .withConverter(productConverter),
        orderBy('name'),
      ))).docs;

      setProducts(docs.map(doc => ({ ...doc.data(), docId: doc.id })));
    }

    getProducts();
  }, []);

  // Live preview with the currently loaded product prices. Submitting
  // recalculates with the latest prices.
  const preview = calculateYield(
    yieldEntry.inputQuantity,
    yieldEntry.inputTotal,
    rows.map(row => ({
      quantity: Number(row.quantity) || 0,
      sellingPrice: products.find(product => product.docId === row.productId)?.price ?? 0,
    })),
  );

  const updateRow = (index: number, changes: Partial<YieldInputRow>) => {
    setRows(prev => prev.map((row, rowIndex) =>
      rowIndex === index ? { ...row, ...changes } : row,
    ));
  };

  return (
    <form
      onSubmit={async event => {
        event.preventDefault();

        try {
          if (rows.some(row => row.productId === '' || !(Number(row.quantity) > 0))) {
            throw new Error('Please fill out every product with a quantity above 0.');
          }

          const productIds = rows.map(row => row.productId);

          if (new Set(productIds).size !== productIds.length) {
            throw new Error('Each product can only be listed once.');
          }

          const yieldEntryRef = doc(db, collections.yield, yieldEntry.docId)
            .withConverter(getCollectionConverter<YieldEntry>());

          await runTransaction(db, async transaction => {
            // Transactions require every read to happen before any write
            const [yieldEntrySnap, ...productSnaps] = await Promise.all([
              transaction.get(yieldEntryRef),
              ...productIds.map(productId => transaction.get(
                doc(db, collections.products, productId)
                  .withConverter(getCollectionConverter<Product>()),
              )),
            ]);

            if (!yieldEntrySnap.exists()) {
              throw new Error('Yield entry no longer exists.');
            }

            const { inputQuantity, inputTotal, isAddedToInventory } = yieldEntrySnap.data();

            if (isAddedToInventory) {
              throw new Error('The yielded products are already in the inventory, so the yield can no longer be edited.');
            }

            const productsData = productSnaps.map(productSnap => {
              if (!productSnap.exists()) {
                throw new Error('A selected product no longer exists.');
              }

              return productSnap.data();
            });

            const outputs = rows.map((row, index) => ({
              productId: row.productId,
              productName: productsData[index].name,
              quantity: Number(row.quantity),
              sellingPrice: productsData[index].price,
            }));

            const result = calculateYield(inputQuantity, inputTotal, outputs);

            if (result.wasteQuantity < 0) {
              throw new Error(`The yielded products weigh more than the ${roundKg(inputQuantity)} kg purchased.`);
            }

            if (result.costRatio === null) {
              throw new Error('At least one yielded product needs a selling price above 0.');
            }

            transaction.update(yieldEntryRef, {
              costRatio: round(result.costRatio, 4),
              wasteQuantity: round(result.wasteQuantity),
              yieldList: outputs.map((output, index) => ({
                ...output,
                priceCost: result.priceCosts[index] ?? 0,
              })),
              yieldPercentage: round(result.yieldPercentage),
            });
          });

          refreshPage();
          formRef.current.close();
          cleanupDataForDialogs?.();
        } catch (error) {
          setFormMessage({
            message: error instanceof Error ? error.message : 'Something went wrong.',
            type: 'error',
          });
        }
      }}
    >
      <dialog
        className={adminModals.modal}
        onCancel={() => cleanupDataForDialogs?.()}
        ref={formRef}
      >
        <div className={adminModals.content}>
          <div className={adminModals.heading}>
            Yield of purchase no. {yieldEntry.purchaseNumber}
          </div>

          <hr />

          <div className={styles.yieldRows}>
            {rows.map((row, index) => (
              <Fragment key={row.key}>
                <label className={classNames(
                  adminModals.input,
                  styles.productInput,
                )}>
                  Product
                  <select
                    onChange={event => updateRow(index, { productId: event.target.value })}
                    value={row.productId}
                  >
                    <option value="">Select</option>
                    {products.map(product => (
                      <option key={product.docId} value={product.docId}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </label>

                <div className={styles.spacer}></div>

                <label className={adminModals.input}>
                  Quantity
                  <input
                    min="0"
                    onChange={event => updateRow(index, { quantity: event.target.value })}
                    placeholder="kg"
                    step="any"
                    type="number"
                    value={row.quantity}
                  />
                </label>

                <label className={adminModals.input}>
                  Computed cost
                  <input
                    readOnly
                    type="text"
                    value={preview.priceCosts[index] === null ? '' : `${formatPeso(preview.priceCosts[index])}/kg`}
                  />
                </label>
              </Fragment>
            ))}
          </div>

          <div className={styles.rowButtons}>
            {rows.length > 1 &&
              <button
                className={styles.removeRow}
                onClick={event => {
                  event.preventDefault();

                  setRows(prev => prev.slice(0, -1));
                }}
                type="button"
              >
                Remove
              </button>
            }
            <button
              className={styles.addRow}
              onClick={event => {
                event.preventDefault();

                setRows(prev => [...prev, createEmptyRow()]);
              }}
              type="button"
            >
              Add
            </button>
          </div>

          <hr />

          <div className={styles.summary}>
            <div>Total yield: <div>{round(preview.totalYielded)} kg</div></div>
            <div className={classNames(preview.wasteQuantity < 0 && styles.warning)}>
              Waste: <div>{round(preview.wasteQuantity)} kg</div>
            </div>
            <div>Yield%: <div>{round(preview.yieldPercentage)}%</div></div>
            <div>
              Cost ratio: <div>{preview.costRatio === null ? '--' : round(preview.costRatio, 4)}</div>
            </div>
          </div>
        </div>

        {formMessage.message !== '' &&
          <div
            className={classNames(
              adminModals.formMessage,
              formMessage.type === 'error' && adminModals.formMessageError,
            )}
          >
            {formMessage.message}
          </div>
        }

        <div className={adminModals.buttons}>
          <button
            className={adminModals.closeButton}
            onClick={event => {
              event.preventDefault();

              formRef.current.close();
              cleanupDataForDialogs?.();
            }}
            type="button"
          >
            Close
          </button>

          <button
            className={adminModals.confirmButton}
            type="submit"
          >
            Save
          </button>
        </div>
      </dialog>
    </form>
  );
}

// Spreads the cost of a supply order over its yielded products by
// quantity × selling price, so every product's priceCost ends up as the same
// fraction (costRatio) of its selling price.
function calculateYield(
  inputQuantity: number,
  inputTotal: number,
  outputs: { quantity: number; sellingPrice: number }[],
) {
  const totalYielded = roundKg(outputs.reduce((sum, output) => sum + output.quantity, 0));
  const totalSellableValue = outputs.reduce(
    (sum, output) => sum + output.quantity * output.sellingPrice,
    0,
  );

  // Without any sellable value, there's nothing to spread the cost over
  const costRatio = totalSellableValue > 0 ? inputTotal / totalSellableValue : null;

  return {
    costRatio,
    priceCosts: outputs.map(output =>
      costRatio === null ? null : round(output.sellingPrice * costRatio),
    ),
    totalYielded,
    wasteQuantity: roundKg(inputQuantity - totalYielded), // Negative if too much was yielded
    yieldPercentage: inputQuantity > 0 ? (totalYielded / inputQuantity) * 100 : 0,
  };
}
