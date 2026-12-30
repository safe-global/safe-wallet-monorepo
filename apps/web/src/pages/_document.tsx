import Document, { Html, Head, Main, NextScript } from 'next/document'

export default class WebCoreDocument extends Document {
  render() {
    return (
      <Html lang="en">
        <Head />
        <body>
          <div>
            <Main />
          </div>
          <NextScript />
        </body>
      </Html>
    )
  }
}
