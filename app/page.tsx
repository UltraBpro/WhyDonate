import path from 'node:path';
import HomeTabs from './components/HomeTabs';
import { listTomImages } from '@/lib/tom-images';

export default async function Home() {
  const images = await listTomImages(path.join(process.cwd(), 'public', 'tom'));
  return <HomeTabs tomImages={images} />;
}
