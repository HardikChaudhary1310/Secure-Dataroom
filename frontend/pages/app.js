import { useEffect } from 'react';
import '../styles.css';

export default function App({ Component, pageProps }) {
    useEffect(() => {

        const script = document.createElement('script');
        script.src = '/disableRecording.js';
        script.async = true;
        document.body.appendChild(script);

        return () => {
            document.body.removeChild(script);
        };
    }, []);

    return <Component {...pageProps} />;
}
