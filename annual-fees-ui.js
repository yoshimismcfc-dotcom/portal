(function(){
'use strict';
const month=document.getElementById('joinMonth'),insurance=document.getElementById('insurance'),out=document.getElementById('feeResult');
if(!month||!insurance||!out)return;
function show(){
 if(insurance.value===''){out.textContent='保険料等の見込額を入力してください。';return;}
 try{const r=SMCAnnualFees.calculate(Number(month.value),Number(insurance.value));out.textContent='団費 '+r.months+'か月 '+r.monthly.toLocaleString('ja-JP')+'円 ＋ 年会費 3,000円 ＋ 保険料等 '+r.insurance.toLocaleString('ja-JP')+'円 ＝ 目安 '+r.total.toLocaleString('ja-JP')+'円';}catch(_){out.textContent='月と保険料の金額を確認してください。';}
}
month.addEventListener('change',show);insurance.addEventListener('input',show);show();
})();
