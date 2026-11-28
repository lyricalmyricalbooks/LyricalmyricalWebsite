import fs from 'node:fs';
import ts from 'typescript';
const path = 'src/app/Checkout.tsx';
let src = fs.readFileSync(path, 'utf8');
const sf = ts.createSourceFile(path, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const edits = [];
function visit(n) {
  if (ts.isNewExpression(n) && n.expression.getText(sf) === 'Error' && n.arguments?.length === 1) {
    const arg = n.arguments[0];
    if (ts.isCallExpression(arg) && arg.expression.getText(sf) === 'c') edits.push({start:n.getStart(sf),end:n.end,text:`new CopyError(checkoutDesign, ${arg.arguments.map(a=>a.getText(sf)).join(', ')})`});
    else if (ts.isBinaryExpression(arg) && ts.isCallExpression(arg.right) && arg.right.expression.getText(sf) === 'c')
      edits.push({start:n.getStart(sf),end:n.end,text:`new CopyError(checkoutDesign, ${arg.right.arguments.map(a=>a.getText(sf)).join(', ')})`});
  }
  ts.forEachChild(n, visit);
}
visit(sf);
edits.sort((a,b)=>b.start-a.start).forEach(e=>src=src.slice(0,e.start)+e.text+src.slice(e.end));
src=src.replace('import { getCopy }', 'import { getCopy, CopyError, copyErrorText }')
 .replace('setDiscountError(c("coDiscountInvalid"))', 'setDiscountError(copyErrorText(err, checkoutDesign, "coDiscountInvalid"))')
 .replace('setDiscountError(c("coDiscountExpired"))', 'setDiscountError(copyErrorText(err, checkoutDesign, "coDiscountExpired"))')
 .replace('{ error: err.message }', '{ error: copyErrorText(err, checkoutDesign, "coStripeError") }')
 .replace('errorText={c("coStripeLoadError")}', 'errorText={c("coStripeLoadError")}\n                          validationText={c("coCardValidationError")}\n                          paymentErrorText={c("coCardPaymentError")}');
fs.writeFileSync(path,src);
