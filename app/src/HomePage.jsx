import { ActionLink, Footer, Header, Icon, Ornament, Photo, TextLink } from './storefront.jsx'
import { collections, examples } from './homeContent.js'

function Hero() {
  return (
    <section className="hero dark-surface" aria-labelledby="hero-title">
      <div className="hero-inner">
        <div className="hero-content">
          <Ornament className="hero-ornament" />
          <h1 id="hero-title">صفا؛ میراثِ طعم <span>و اصالتِ تبریز</span></h1>
          <p>آجیل ممتاز، خشکبار و شیرینی‌های سنتی تبریز، برای پذیرایی و هدیه‌دادن.</p>
          <div className="hero-actions">
            <ActionLink href="#collections" inverse>کشف طعم‌های صفا</ActionLink>
            <TextLink href="#story">قصهٔ صفا</TextLink>
          </div>
        </div>
        <figure className="hero-art">
          <Photo name="hero" alt="ظرف برنجی پر از آجیل و شیرینی پسته‌ای بر پارچهٔ لاجوردی" width={1440} height={960} sizes="(min-width: 1600px) 912px, (min-width: 704px) 57vw, 100vw" eager />
        </figure>
      </div>
    </section>
  )
}

function Collections() {
  return (
    <section id="collections" className="section shell" tabIndex={-1} aria-labelledby="collections-title">
      <div className="section-intro">
        <h2 id="collections-title">طعم‌های صفا</h2>
        <p>از آجیل پذیرایی تا شیرینی و سوغات تبریز.</p>
      </div>
      <ul className="collection-grid">
        {collections.map(({ id, title, href }) => (
          <li key={id} className={`collection-tile collection-tile--${id}`}>
            <a href={href}>
              <Photo name={`collection-${id}`} alt="" />
              <span className="collection-tile__label"><span>{title}</span><Icon name="left" /></span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}

function GiftFeature() {
  return (
    <section id="gifts" className="gift dark-surface" tabIndex={-1} aria-labelledby="gift-title">
      <div className="shell gift-inner">
        <figure className="gift-art">
          <Photo name="gift" alt="جعبهٔ مفهومی سرمه‌ای با روبان و بخش‌های جداگانه برای آجیل و شیرینی" width={960} height={720} />
          <figcaption>طرح مفهومی بسته‌بندی</figcaption>
        </figure>
        <div className="gift-content">
          <Ornament className="section-ornament" />
          <h2 id="gift-title">اصالت تبریز،<br /> در بسته‌بندی صفا</h2>
          <p>هدیه‌ای برای گفتنِ «به یادت بودم». آجیل، خشکبار و شیرینی‌های تبریز، کنار هم برای لحظه‌ای که می‌خواهید به کسی احترام و توجه نشان دهید.</p>
          <TextLink href="#selected">دیدن طعم‌های پیشنهادی</TextLink>
        </div>
      </div>
    </section>
  )
}

function ProductPreview({ example }) {
  const { id, name, description, alt } = example

  return (
    <article id={`example-${id}`} className="product" tabIndex={-1}>
      <Photo name={`product-${id}`} alt={alt} width={500} height={500} />
      <h3>{name}</h3>
      <p>{description}</p>
    </article>
  )
}

function SelectedProducts() {
  return (
    <section id="selected" className="section shell" tabIndex={-1} aria-labelledby="selected-title">
      <div className="section-intro">
        <h2 id="selected-title">منتخب صفا</h2>
        <p>نمونه‌هایی از طعم‌های مجموعه با تصاویر مفهومی.</p>
      </div>
      <div className="product-grid">
        {examples.map((example) => <ProductPreview key={example.id} example={example} />)}
      </div>
    </section>
  )
}

function Story() {
  return (
    <section id="story" className="story" tabIndex={-1} aria-labelledby="story-title">
      <div className="shell story-inner">
        <figure className="story-art">
          <Photo name="tabriz-bazaar" alt="تصویر مفهومی از راستهٔ بازار با طاق‌های آجری الهام‌گرفته از تبریز" />
          <figcaption>تصویر مفهومی، الهام‌گرفته از بازار تبریز</figcaption>
        </figure>
        <div className="story-content">
          <Ornament className="section-ornament" />
          <h2 id="story-title">از سفره‌های تبریز</h2>
          <p>از نوقای کنار استکان چای تا آجیلِ پیش روی مهمان، طعم‌های تبریز با رسم میزبانی‌اش گره خورده‌اند.</p>
          <p>صفا از همین رسم الهام می‌گیرد. به انتخاب خوراکی‌ها، شیوهٔ پذیرایی و جزئیات بسته‌بندی فکر می‌کنیم تا بتوانید این طعم‌ها را با دیگران شریک شوید.</p>
          <ActionLink href="#collections">دیدن دسته‌بندی‌ها</ActionLink>
        </div>
      </div>
    </section>
  )
}

export function HomePage() {
  return (
    <>
      <a className="skip-link" href="#main-content">رفتن به محتوای اصلی</a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Hero />
        <Collections />
        <GiftFeature />
        <SelectedProducts />
        <Story />
      </main>
      <Footer />
    </>
  )
}
