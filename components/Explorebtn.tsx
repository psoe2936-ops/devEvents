'use client'

import Image from 'next/image'

const Explorebtn = () => {
    return (
        <a href='#events' id='explore-btn' className='mt-7 mx-auto inline-flex items-center gap-2'>
            <span>Explore Events</span>
            <Image src='/icons/arrow-down.svg' alt='arrow-down' width={24} height={24} />
        </a>
    )
}
export default Explorebtn
