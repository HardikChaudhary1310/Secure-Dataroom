(function () {
    document.addEventListener('keydown', function (e) {

        if (
            (e.ctrlKey && e.key.toLowerCase() === 'p') ||
            (e.key === 'PrintScreen') ||
            (e.metaKey && e.shiftKey && e.key.toLowerCase() === '4') ||
            (e.key === 'F12') ||
            (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'i') ||
            (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'c') ||
            (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'j') ||
            (e.key === 'ContextMenu') ||
            (e.key === 'ScrollLock') ||
            (e.code === 'MediaRecord') ||
            ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') ||
            (e.key === 'g' && e.metaKey) ||
            (e.key === 'r' && e.altKey && e.metaKey)
        ) {
            e.preventDefault();
            e.stopPropagation();
            alert('⚠️ Screen recording and screenshot functions are disabled.');
            return false;
        }
    });


    window.addEventListener('focus', () => {
        document.body.style.filter = 'none';
    });

    window.addEventListener('blur', () => {
        document.body.style.filter = 'blur(10px)';
    });
})();
