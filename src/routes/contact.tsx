import { createFileRoute } from '@tanstack/react-router';
import { PublicPage } from '@/components/marketing/public-page';
import { pageHead } from '@/lib/presenterhq/seo';
export const Route=createFileRoute('/contact')({head:()=>pageHead("Contact","Questions about PresenterHQ? Contact Bizooma through your existing Bizooma representative. A public support address has not yet been provided; we do not co",'/contact'),component:()=> <PublicPage title={"Let\u2019s talk about your next chapter."} description={"Questions about PresenterHQ? Contact Bizooma through your existing Bizooma representative. A public support address has not yet been provided; we do not collect contact submissions on this page."}/>});
