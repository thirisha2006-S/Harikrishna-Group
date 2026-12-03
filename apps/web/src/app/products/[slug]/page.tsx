import { ProductDetail } from '@/components/ProductDetail';

export default function ProductPage({ params }: { params: { slug: string } }) {
  return <ProductDetail slug={params.slug} />;
}