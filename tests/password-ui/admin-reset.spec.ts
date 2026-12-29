import {test,expect} from '@playwright/test';
test('administrator confirms identity, receives one-time password without email and clears it on close',async({page})=>{
 const calls:unknown[]=[];
 await page.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1')return route.abort();
  if(u.pathname==='/parent-applications/admin/password-reset/by-identity'){
   calls.push(route.request().postDataJSON());return route.fulfill({status:201,contentType:'application/json',body:JSON.stringify({temporaryPassword:'SyntheticTemp!39',expiresAt:new Date(Date.now()+1800000).toISOString()})});
  }
  return route.continue();
 });
 await page.goto('/password-demo.html?screen=admin-password-reset');
 await page.getByRole('button',{name:'איפוס סיסמה לטיוטת הרשמה'}).click();
 const issue=page.getByRole('button',{name:'הנפקת סיסמה זמנית'});await expect(issue).toBeDisabled();
 await page.getByLabel('תעודת זהות הפונה').fill('123456782');await expect(issue).toBeDisabled();
 await page.getByRole('checkbox',{name:'אימתתי באופן עצמאי את זהות הפונה'}).check();await issue.click();
 await expect(page.getByLabel('סיסמה זמנית — מוצגת רק כעת')).toHaveValue('SyntheticTemp!39');
 expect(calls).toEqual([{identifier:'123456782',identityVerified:true}]);
 await page.getByRole('button',{name:'סגירה',exact:true}).click();
 await page.getByRole('button',{name:'איפוס סיסמה לטיוטת הרשמה'}).click();
 await expect(page.getByLabel('סיסמה זמנית — מוצגת רק כעת')).toHaveCount(0);
 expect(await page.evaluate(()=>JSON.stringify({local:{...localStorage},session:{...sessionStorage}}))).not.toContain('SyntheticTemp!39');
});
