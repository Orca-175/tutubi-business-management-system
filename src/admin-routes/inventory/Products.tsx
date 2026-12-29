import type { InventorySummary, ProductData } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { doc, getDoc } from 'firebase/firestore';
import { useState } from 'react';
import { BiSolidEdit, BiSolidTagX } from 'react-icons/bi';
import { collections } from 'shared/interfaces/firestore-collection-strings';

import type { FilterConfig } from '../../interfaces/FilterConfig';

import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog';
import { TableCardButtons } from '../../components/TableCardButtons';
import { TabledPage } from '../../components/TabledPage/TabledPage';
import { PRODUCT_CATEGORIES } from '../../constants/productCategories';
import { TabledPageContext } from '../../context/TabledPageContext';
import { getCollectionConverter } from '../../firebase/converters/collectionConverter';
import { productConverter } from '../../firebase/converters/collectionConverters';
import { db } from '../../firebase/firebase';
import { deleteProduct } from '../../firebase/mutations/products';
import { useTabledPage } from '../../hooks/useTabledPage';
import adminCommon from '../../styles/common-styles/AdminCommon.module.scss';
import adminModals from '../../styles/common-styles/AdminModals.module.scss';
import { formatPeso } from '../../utils/helpers/formatting';
import { ProductForm } from './ProductForm';
import styles from './Products.module.scss';

const filterConfig: FilterConfig = {
  normal: [
    {
      field: 'name',
      label: 'Product name',
      type: 'text',
    },
    {
      field: 'category',
      label: 'Category',
      options: PRODUCT_CATEGORIES,
      type: 'select',
    },
  ],
  ranged: [
    {
      field: 'price',
      label: 'Price',
      type: 'number',
    },
    {
      field: 'shelfLife',
      label: 'Shelf life',
      type: 'number',
    },
  ],
};

export function Products() {
  const [productsData, setProductsData] = useState<ProductData[]>([]);

  const [isDeleteMode, setIsDeleteMode] = useState(false);
  const [isMoreExpanded, setIsMoreExpanded] = useState(false);

  const [isAdding, setIsAdding] = useState(false);
  const [productToEdit, setProductToEdit] = useState<null | ProductData>(null);
  // stockKg is null if it couldn't be checked
  const [productToDelete, setProductToDelete] = useState<null | { product: ProductData; stockKg: null | number; }>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteErrorMessage, setDeleteErrorMessage] = useState('');

  const tabledPage = useTabledPage(collections.products, productConverter, 'name', setProductsData);

  async function openDeleteDialog(product: ProductData) {
    setDeleteErrorMessage('');
    setProductToDelete({ product, stockKg: await getStockKg(product.docId) });
  }

  async function confirmDelete(product: ProductData) {
    setDeleteErrorMessage('');
    setIsDeleting(true);

    try {
      await deleteProduct(product);
      setProductToDelete(null);
      tabledPage.refreshPage();
    } catch (error) {
      console.error('Failed to delete the product:', error);
      setDeleteErrorMessage('Couldn\'t delete the product. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <TabledPageContext value={tabledPage}>
      <TabledPage
        collectionString={collections.products}
        filterConfig={filterConfig}
        setData={setProductsData}
      >
        <>
          <TableCardButtons
            isDeleteMode={isDeleteMode}
            isMoreExpanded={isMoreExpanded}
            onNew={() => setIsAdding(true)}
            setIsDeleteMode={setIsDeleteMode}
            setIsMoreExpanded={setIsMoreExpanded}
          />

          {productsData.length === 0 ? (
            <div className={adminCommon.dataNotFoundMessage}>No products found.</div>
          ) : (
            <ProductsTable
              isDeleteMode={isDeleteMode}
              onDelete={openDeleteDialog}
              onEdit={setProductToEdit}
              products={productsData}
            />
          )}
        </>
      </TabledPage>

      {(isAdding || productToEdit) && (
        <ProductForm
          onClose={() => {
            setIsAdding(false);
            setProductToEdit(null);
          }}
          onSaved={tabledPage.refreshPage}
          product={productToEdit ?? undefined}
        />
      )}

      <ConfirmDialog
        confirmLabel="Delete"
        heading="Delete this product?"
        isBusy={isDeleting}
        isDanger
        isOpen={productToDelete !== null}
        onCancel={() => setProductToDelete(null)}
        onConfirm={() => {
          if (productToDelete) {
            confirmDelete(productToDelete.product);
          }
        }}
        theme="admin"
      >
        {productToDelete && (
          <>
            {productToDelete.product.name} will be removed from the store. Past orders aren't affected.
            You can't undo this.

            {productToDelete.stockKg > 0 && (
              <p>
                <strong>
                  There's still {productToDelete.stockKg} kg of it in the inventory, which can't be
                  ordered once it's deleted.
                </strong>
              </p>
            )}

            {deleteErrorMessage && (
              <p
                className={classNames(adminModals.formMessage, adminModals.formMessageError)}
                role="alert"
              >
                {deleteErrorMessage}
              </p>
            )}
          </>
        )}
      </ConfirmDialog>
    </TabledPageContext>
  );
}

// How much of a product is in active batches. Only for the warning when
// deleting, so failing to get it doesn't get in the way.
async function getStockKg(productId: string) {
  try {
    // A summary's document ID is its product's document ID. A product that
    // has never had stock doesn't have one.
    const summarySnap = await getDoc(
      doc(db, collections.inventorySummaries, productId)
        .withConverter(getCollectionConverter<InventorySummary>()),
    );

    return summarySnap.data()?.totalCurrentQuantity ?? 0;
  } catch (error) {
    console.error('Failed to check the product\'s stock:', error);
    return null;
  }
}

function ProductsTable({ isDeleteMode, onDelete, onEdit, products }: {
  isDeleteMode: boolean;
  onDelete: (product: ProductData) => void;
  onEdit: (product: ProductData) => void;
  products: ProductData[];
}) {
  return (
    <div className={adminCommon.tableContainer}>
      <table className={adminCommon.tableAdmin}>
        <thead>
          <tr>
            <th>Picture</th>
            <th>Product name</th>
            <th>Category</th>
            <th>Price per kg</th>
            <th>Shelf life</th>
            <th className={adminCommon.tableButtonHeading}>{isDeleteMode ? 'Delete' : 'Edit'}</th>
          </tr>
        </thead>
        <tbody>
          {products.map(product => (
            <tr key={product.docId}>
              <td>
                {product.imageUrl ? (
                  <img
                    alt={product.name}
                    className={styles.picture}
                    src={product.imageUrl}
                  />
                ) : '--'}
              </td>
              <td>{product.name}</td>
              <td>{product.category}</td>
              <td>{formatPeso(product.price)}</td>
              <td>{product.shelfLife} days</td>
              <td className={adminCommon.tableButtonCell}>
                {isDeleteMode ? (
                  <button
                    aria-label={`Delete ${product.name}`}
                    className={adminCommon.tableButtonDelete}
                    onClick={() => onDelete(product)}
                    type="button"
                  >
                    <BiSolidTagX />
                  </button>
                ) : (
                  <button
                    aria-label={`Edit ${product.name}`}
                    className={adminCommon.tableButtonNormal}
                    onClick={() => onEdit(product)}
                    type="button"
                  >
                    <BiSolidEdit />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
