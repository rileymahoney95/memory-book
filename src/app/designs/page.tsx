import DesignThumbnail from './components/design-thumbnail';

export default function DesignsPage() {
  return (
    <div className='p-6'>
      <h1 className='text-3xl font-semibold mb-8'>Memorial Site Designs</h1>

      <DesignThumbnail
        href='https://www.james-flavell-memorial.com/'
        src='/thumbnails/jmf.png'
        title='James Flavell Memorial'
        description='Fort Lauderdale, Florida'
      />
    </div>
  );
}
