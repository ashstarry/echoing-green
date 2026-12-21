export const puppetTags='bread letter snow sea moon cat train flower lantern music rain tea kite star bird fish fox bell book umbrella home wind light dance song river tree cake child dream dragon mountain boat rabbit love smoke'.split(' ');
export function plainGreeting(text){
 return /^(?:(?:hi|hello|hey|greetings|good (?:morning|evening|afternoon))(?: there)?(?: (?:little |dear )?(?:town|everyone|neighbors|koyoi))?|(?:你好|您好|早安|晚安)(?:小镇)?|小镇你好)$/iu.test(text.toLowerCase().replace(/[.,!?，。！、？]/g,' ').trim().replace(/\s+/g,' '));
}
