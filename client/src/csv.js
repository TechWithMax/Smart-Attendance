export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Network columns are optional: leave cidrs and allow_network blank for GPS-only offices.
export const OFFICE_TEMPLATE =
  'subsidiary_code,name,code,address,lat,lng,radius_m,cidrs,allow_gps,allow_network\n' +
  'ABC,Head Office,ABC-HQ,"1 Independence Ave, Accra",5.6037,-0.1870,150,203.0.113.0/24;198.51.100.7,true,true\n' +
  'ABC,Kumasi Branch,ABC-KSI,"Adum, Kumasi",6.6885,-1.6244,100,,,\n';

export const EMPLOYEE_TEMPLATE =
  'employee_id,name,email,subsidiary_code,office_codes,role\n' +
  'E1001,Ama Mensah,ama@example.com,ABC,ABC-HQ,employee\n';
