(function (root) {
  function controlKey(node) {
    if (node.nodeType !== 1) return "";
    return node.id || node.getAttribute("data-key") || node.getAttribute("data-bind") ||
      node.getAttribute("oninput") || node.getAttribute("onchange") || "";
  }

  function compatible(current, next) {
    return current.nodeType === next.nodeType && current.nodeName === next.nodeName &&
      controlKey(current) === controlKey(next);
  }

  function patchNode(current, next) {
    if (current.nodeType !== 1) {
      if (current.nodeValue !== next.nodeValue) current.nodeValue = next.nodeValue;
      return;
    }
    const active = current === document.activeElement;
    for (const attribute of [...current.attributes]) {
      if (!next.hasAttribute(attribute.name) && !["title", "data-guide-key"].includes(attribute.name) && !(current.matches("details") && attribute.name === "open")) {
        current.removeAttribute(attribute.name);
      }
    }
    for (const attribute of next.attributes) {
      if (current.getAttribute(attribute.name) !== attribute.value) current.setAttribute(attribute.name, attribute.value);
    }
    if (current.matches("input,textarea")) {
      if (!active && current.type !== "file" && current.value !== next.value) current.value = next.value;
      if (current.matches('input[type="checkbox"],input[type="radio"]')) current.checked = next.checked;
      return;
    }
    patchChildren(current, next);
    if (current.matches("select") && current.value !== next.value) current.value = next.value;
  }

  function patchChildren(parent, next) {
    const decorations = [...parent.children].filter(node => node.matches(".guide-badge,.rc-tag-assist"));
    let cursor = parent.firstChild;
    for (const desired of [...next.childNodes]) {
      while (cursor && decorations.includes(cursor)) cursor = cursor.nextSibling;
      if (cursor && compatible(cursor, desired)) {
        patchNode(cursor, desired);
        cursor = cursor.nextSibling;
        continue;
      }
      const key = controlKey(desired);
      const match = key && [...parent.childNodes].find(node => !decorations.includes(node) && compatible(node, desired));
      if (match) {
        parent.insertBefore(match, cursor);
        patchNode(match, desired);
      } else {
        parent.insertBefore(desired.cloneNode(true), cursor);
      }
    }
    while (cursor) {
      const following = cursor.nextSibling;
      if (!decorations.includes(cursor)) cursor.remove();
      cursor = following;
    }
  }

  function preserveView(action) {
    const active = document.activeElement;
    const selection = active && typeof active.selectionStart === "number" ?
      [active.selectionStart, active.selectionEnd, active.selectionDirection] : null;
    const scrolls = [];
    for (let ancestor = active; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
      if (ancestor.scrollHeight > ancestor.clientHeight || ancestor.scrollWidth > ancestor.clientWidth) {
        scrolls.push([ancestor, ancestor.scrollLeft, ancestor.scrollTop]);
      }
    }
    const left = window.scrollX, top = window.scrollY;
    const result = action();
    if (active?.isConnected && document.activeElement !== active) active.focus({ preventScroll: true });
    if (selection && active?.isConnected) {
      try { active.setSelectionRange(...selection); } catch {}
    }
    for (const [element, xPosition, yPosition] of scrolls) {
      element.scrollLeft = xPosition;
      element.scrollTop = yPosition;
    }
    if (window.scrollX !== left || window.scrollY !== top) window.scrollTo({ left, top, behavior: "instant" });
    return result;
  }


  // RC_DROPDOWN_0263
  const rcCollator=new Intl.Collator("en-US",{numeric:true,sensitivity:"base"});
  function rcSortMenus(scope,prepare=false){
    for(const menu of scope.querySelectorAll("select,datalist")){
      const dl=menu.tagName==="DATALIST";
      const chosen=dl?[]:Array.from(menu.options).filter(function(o){return o.selected;});
      if(prepare)if(!dl)if(!menu.multiple)if(!chosen.length){
        const first=Array.from(menu.options).find(function(o){return !o.disabled;});
        if(first)chosen.push(first);
      }
      function sort(parent){
        const old=Array.from(parent.children);
        const next=old.slice();
        const label=function(o){return o.label||o.textContent.trim()||o.value||"";};
        function pinned(o){
          if(dl||o.tagName!=="OPTION")return false;
          return !o.value||o.value==="__custom__"||o.value==="review";
        }
        let i=0;
        while(i!==next.length){
          if(pinned(next[i])){i++;continue;}
          let j=i+1;
          while(j!==next.length){
            if(pinned(next[j])||next[j].tagName!==next[i].tagName)break;
            j++;
          }
          next.splice(i,j-i,...next.slice(i,j).sort(function(a,b){return rcCollator.compare(label(a),label(b));}));
          i=j;
        }
        let changed=false;
        next.forEach(function(o,k){if(parent.children[k]!==o){parent.insertBefore(o,parent.children[k]||null);changed=true;}});
        return changed;
      }
      let changed=false;
      for(const g of menu.querySelectorAll("optgroup"))if(sort(g))changed=true;
      if(sort(menu))changed=true;
      if(!changed||dl)continue;
      if(prepare)if(!menu.multiple)if(chosen.length===1)if(!Array.from(menu.options).some(function(o){return o.defaultSelected;}))chosen[0].defaultSelected=true;
      if(menu.multiple)for(const o of menu.options)o.selected=chosen.includes(o);
      else if(chosen.length)chosen[0].selected=true;
      else menu.selectedIndex=-1;
    }
  }
  rcSortMenus(document);
  new MutationObserver(function(records){
    if(records.some(function(r){
      const t=r.target.nodeType===1?r.target:r.target.parentElement;
      if(t?.closest("select,datalist"))return true;
      return Array.from(r.addedNodes).some(function(n){return n.nodeType===1?(n.matches("select,datalist")||n.querySelector("select,datalist")):false;});
    }))rcSortMenus(document);
  }).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["label","value"]});
  root.rcPatchHTML = function (element, markup) {
    if (!element) return;
    return preserveView(() => {
      const template = document.createElement("template");
      template.innerHTML = markup;
      rcSortMenus(template.content, true);
      patchChildren(element, template.content);
    });
  };
  root.rcPreserveView = preserveView;
})(globalThis);
