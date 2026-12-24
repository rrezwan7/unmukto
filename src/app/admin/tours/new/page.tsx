import {requireAdminPage} from "@/lib/admin-auth"
import Form from "./form"
export default async function Page(){await requireAdminPage();return <Form/>}
