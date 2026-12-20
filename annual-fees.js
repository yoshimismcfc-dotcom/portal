(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SMCAnnualFees=api;})(globalThis,function(){
'use strict';
function calculate(month,insurance){
 if(!Number.isInteger(month)||month<1||month>12||!Number.isSafeInteger(insurance)||insurance<0||insurance>1000000)throw Error('入力を確認してください');
 const months=month>=4?16-month:4-month;
 return {months,monthly:months*1000,annual:3000,insurance,total:months*1000+3000+insurance};
}
return {calculate};
});
