import test from 'node:test';
import assert from 'node:assert/strict';
import {stringifyJsonLd} from '../src/lib/json-ld.js';
test('JSON-LD cannot close the script while retaining the original parsed value',()=>{
 const input={image:'https://example.com/</script><script>alert(1)</script>',name:'Customer’s project'};
 const encoded=stringifyJsonLd(input);assert.ok(!encoded.includes('</script>'));assert.deepEqual(JSON.parse(encoded),input);
});
