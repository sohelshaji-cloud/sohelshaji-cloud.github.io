function logged(){return sessionStorage.getItem('hk_login')==='1'}
function need(){if(!logged())location.href='login.html'}
