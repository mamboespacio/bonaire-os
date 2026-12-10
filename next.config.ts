import type {NextConfig} from 'next';
const config:NextConfig={
  outputFileTracingIncludes:{'/*':['./site/**/*.html']},
  async redirects(){return [
    {source:'/index.html',destination:'/',permanent:true},
    {source:'/brochure/index.html',destination:'/brochure',permanent:true},
    ...[['punta-del-este','pde'],['buenos-aires','bsas'],['montevideo','mvd']].flatMap(([old,key])=>[
      {source:`/eventos/${old}.html`,destination:`/eventos/${key}`,permanent:true},
      {source:`/brochure/eventos/${old}.html`,destination:`/eventos/${key}`,permanent:true},
      {source:`/eventos/${key}/index.html`,destination:`/eventos/${key}`,permanent:true},
    ]),
  ]},
  async headers(){return [{source:'/os/:path*',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'},{key:'Cache-Control',value:'private, no-store'}]},{source:'/api/bonaire',headers:[{key:'Cache-Control',value:'private, no-store'},{key:'X-Robots-Tag',value:'noindex, nofollow'}]}]}
};
export default config;
