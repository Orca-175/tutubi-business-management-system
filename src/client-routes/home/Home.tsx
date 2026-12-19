import porkBelly from '../../assets/pork/Pork_Belly_Liempo.jpeg';
import { ProductCard } from './ProductCard';

export function Home() {
  const description = `
    Pork Belly (Liempo) is a tender cut from the belly of the pig.
    It is a versatile cut used in viands like Sinigang, or Adobo.
  `;
  return <ProductCard
    description={description}
    image={porkBelly}
    price={40}
    productId=""
    productName="Pork Belly"
  />;
}
