import type { Product } from 'shared/interfaces/firestore-collections';

import classNames from 'classnames';
import { useState } from 'react';
import { BiSearch } from 'react-icons/bi';

import { useStorefrontProducts } from '../../hooks/useStorefrontProducts';
import styles from './Home.module.scss';
import { ProductCard } from './ProductCard';

const ALL_CATEGORIES = 'All';

// Fixed, so the chips keep their order and don't disappear when a category
// has no products
const CATEGORIES: (Product['category'] | typeof ALL_CATEGORIES)[] = [ALL_CATEGORIES, 'Pork', 'Beef', 'Chicken'];

export function Home() {
  const [search, setSearch] = useState('');
  const [currentCategory, setCurrentCategory] = useState<(typeof CATEGORIES)[number]>(ALL_CATEGORIES);

  const { error, isLoading, products } = useStorefrontProducts();

  const query = search.trim().toLowerCase();
  const visibleProducts = products
    .filter(product =>
      (currentCategory === ALL_CATEGORIES || product.category === currentCategory)
      && product.name.toLowerCase().includes(query),
    )
    .sort((a, b) =>
      CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)
      || a.name.localeCompare(b.name),
    );

  const getMessage = () => {
    if (error) {
      return 'Couldn\'t load the products. Please try again later.';
    }
    if (isLoading) {
      return 'Loading products...';
    }
    if (visibleProducts.length === 0) {
      return products.length === 0 ? 'No products are available yet.' : 'No products match your search.';
    }
    return null;
  };

  const message = getMessage();

  return (
    <div className={styles.root}>
      <section className={styles.products}>
        <h2 className={styles.productsHeading}>Our Products</h2>

        <div className={styles.toolbar}>
          <label className={styles.search}>
            <BiSearch />
            <input
              onChange={e => setSearch(e.target.value)}
              placeholder="Search products"
              type="text"
              value={search}
            />
          </label>

          <div className={styles.categories}>
            {CATEGORIES.map(category => (
              <button
                className={classNames(
                  styles.chip,
                  { [styles.chipActive]: category === currentCategory },
                )}
                key={category}
                onClick={() => setCurrentCategory(category)}
                type="button"
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        {message
          ? <p className={styles.message}>{message}</p>
          : (
            <div className={styles.productList}>
              {visibleProducts.map(product => (
                <ProductCard
                  description={product.description}
                  image={product.imageUrl}
                  key={product.docId}
                  orderable={product.orderableQuantity}
                  price={product.price}
                  productId={product.docId}
                  productName={product.name}
                  reservable={product.reservableQuantity}
                />
              ))}
            </div>
          )}
      </section>
    </div>
  );
}
