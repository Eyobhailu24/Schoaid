export type Review = { id:string; kind:'document'|'essay'; notes:string; status:string; createdAt:string;
 assignedTo:string|null; feedback:string|null; student:string; fileId:string|null };
